# Implementation Report: First-Party Telemetry, Funnel Analytics & Structured Logging

- **Branch:** `feat/first-party-telemetry` (branched off `feat/ecommerce-checkout-m5-prep`)
- **Date:** 2026-12-26
- **Guardrails Preserved:**
  - `functions/index.js` — **untouched** (coordinator wiring snippet below)
  - `firestore.rules` — **untouched** (coordinator rule snippet below)
  - Live B2B `quotes/` and `mail/` flows — **untouched**

---

## 1. Architecture Overview (Zero-PII, GPC-Compliant, Low-Firestore-Read-Cost)

### Client-Side Event Batching (`src/utils/telemetry.js`)
- **GPC Compliance:** Reuses `isAnalyticsOptedOut()` and `sanitizeAnalyticsUrl()` from `src/utils/analytics.js`. When `navigator.globalPrivacyControl === true`, all client telemetry is a strict no-op (zero storage writes, zero buffered events, zero network requests).
- **Anonymous Ephemeral IDs:** Generates random UUID `sessionId` (persisted in `sessionStorage` under `triya_telemetry_sid`) and random UUID `visitorId` (persisted in `localStorage` under `triya_telemetry_vid`, with in-memory fallback).
- **Zero-PII Allowlist:** Strips all disallowed properties (`email`, `customerName`, `customerPhone`, `shippingAddress`, `personalizationNote`, etc.), strips query strings (including Stripe `session_id`) from `path`, and scrubs email/phone patterns from free-text fields (`search_query`, `client_error`).
- **Batching & Flush Triggers:** Buffers events in memory and flushes via `POST /api/ingestTelemetry` (graceful no-op when `isLiveBackendEnabled()` is `false`):
  - Every **12 seconds** (`FLUSH_INTERVAL_MS = 12_000`)
  - Immediately at **15 buffered events** (`MAX_BUFFER_SIZE = 15`)
  - Via `navigator.sendBeacon` (with `fetch(..., { keepalive: true })` fallback) on `visibilitychange` (`hidden`) and `pagehide`
- **Global Error Capture:** `initTelemetryListeners()` captures `window` `error` and `unhandledrejection` events as scrubbed `client_error` telemetry.
- **20 Supported Events:** `page_view`, `product_impression`, `product_click`, `modal_open`, `image_swipe`, `variant_select`, `search_query`, `tag_filter`, `add_to_cart`, `remove_from_cart`, `cart_open`, `shipping_upgrade_select`, `checkout_started`, `checkout_error`, `etsy_clickout`, `faq_view`, `faq_deflected`, `support_submitted`, `order_lookup`, `client_error`.
- **Storefront Wiring (alongside existing GA4):**
  - `src/components/AnalyticsTracker.jsx` (`page_view`, global `client_error` & flush listeners)
  - `src/pages/BrowseHome.jsx` (`product_impression`, `product_click`, `modal_open`, `image_swipe`, `variant_select`, `search_query`, `tag_filter`, `add_to_cart`, `remove_from_cart`, `cart_open`, `checkout_started`, `checkout_error`, `etsy_clickout`)
  - `src/pages/FaqPage.jsx` (`faq_view`, `faq_deflected`, `etsy_clickout`)
  - `src/components/prototype/SupportIssueModal.jsx` (`support_submitted`, zero email/message PII)
  - `src/pages/OrderLookupPrototype.jsx` (`order_lookup` outcome only, zero email/orderNumber PII)

### 3-Tier Low-Read-Cost Backend Ingestion (`functions/ecommerce/ingestTelemetry.js`)
- Pure, dependency-injected, Zod-validated handler (`handleIngestTelemetry`):
  - **16 KB** hard payload size cap (`413`)
  - **Max 30 events** per batch, strict event-name enum, `.strict()` schema rejecting unknown/PII keys (`400`)
  - Rejects raw emails, US phone numbers, and query strings / `session_id=` (`400`)
  - Per-IP durable rate limit (`60` batches/IP/hour via `rate_limits/`, `429`)
- **Zero 1-doc-per-event Firestore writes:**
  1. **Structured Cloud Logging (`firebase-functions/logger`):** Emits every event as structured JSON (`type: "telemetry_event"`, `event`, `sessionId`, `visitorId`, `sku`, `path`, `ts`) for near-zero-cost Cloud Logging / BigQuery Log Sink analytics.
  2. **Daily Pre-Aggregated Funnel Rollups (`telemetry_daily/YYYY-MM-DD`):** Atomically increments `totalEvents`, `events.{eventName}`, and `skus.{sku}.{eventName}` using `FieldValue.increment(n)` in a single write per batch — a 30-day funnel dashboard costs only **30 Firestore reads** total.
  3. **Compact Session Journeys (`telemetry_sessions/{sessionId}`):** Stores a capped array (max **50** lightweight `{ e, sku?, path?, ts }` steps) with a **90-day `expiresAt` TTL** — inspecting any customer journey costs **1 Firestore read**.

### Backend Structured Logging (`functions/ecommerce/logger.js`)
- Lightweight structured JSON logger wrapper using `firebase-functions/logger` when available and falling back to structured `console` JSON in unit tests, with automatic PII key stripping and email/phone/`session_id=` redaction.
- Wired structured `function_lifecycle` logs (`fn`, `outcome`, `durationMs`, `orderId`/`sku`, `errorCode`) into:
  - `functions/ecommerce/createCheckoutSession.js`
  - `functions/ecommerce/stripeWebhook.js`
  - `functions/ecommerce/lookupOrder.js`
  - `functions/ecommerce/submitSupportIssue.js`
  - `functions/ecommerce/onOrderCreated.js`
  - `functions/ecommerce/adminUpdateFulfillment.js`
  - `functions/ecommerce/adminIssueRefund.js`

---

## 2. Coordinator Wiring Snippets (Not Modified in This Branch)

### A. `functions/index.js` Export
Add alongside the other public v2 HTTPS endpoints (and add `{ "source": "/api/ingestTelemetry", "function": { "functionId": "ingestTelemetry" } }` to `firebase.json` rewrites):

```javascript
exports.ingestTelemetry = onRequest({ maxInstances: 10 }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  try {
    const { handleIngestTelemetry } = await import('./ecommerce/ingestTelemetry.js');
    const result = await handleIngestTelemetry({
      body: req.body,
      rawByteLength: req.rawBody ? Buffer.byteLength(req.rawBody) : null,
      clientIp: getClientIp(req),
      db: getStorefrontDb(),
    });
    res.status(result.statusCode).json(result.body);
  } catch (err) {
    sendJsonError(res, err);
  }
});
```

### B. `firestore.rules` Admin-Read Rules
Add inside `match /databases/{database}/documents`:

```javascript
    // First-Party Telemetry: admin read only; ALL writes via Cloud Functions
    match /telemetry_daily/{dayKey} {
      allow read: if isAdmin();
      allow write: if false;
    }
    match /telemetry_sessions/{sessionId} {
      allow read: if isAdmin();
      allow write: if false;
    }
```

### C. Firestore TTL Policy (Deploy Once in GCP / Firebase Console)
- Enable Firestore native TTL on collection group `telemetry_sessions`, field `expiresAt` (90-day automatic cleanup).

---

## 3. Verification Results

| Check | Result |
|---|---|
| `npm test` | **18/18 test files passed (84/84 tests)** |
| `npm run test:rules` | **7/7 test files passed (29/29 tests)** against local Firestore Emulator |
| `npm run lint` | **0 errors** (5 pre-existing warnings in `Hero.jsx` and `ProductBrowser.jsx`) |
| `npm run build` | **0 errors** (`vite build` succeeded) |

---

## 4. Files Changed / Added

**Created:**
- `src/utils/telemetry.js`
- `functions/ecommerce/logger.js`
- `functions/ecommerce/ingestTelemetry.js`
- `tests/unit/telemetry.test.js`
- `tests/rules/ecommerce.telemetry.test.js`
- `docs/ecommerce/REPORT_TELEMETRY.md`

**Modified:**
- `src/components/AnalyticsTracker.jsx`
- `src/pages/BrowseHome.jsx`
- `src/pages/FaqPage.jsx`
- `src/components/prototype/SupportIssueModal.jsx`
- `src/pages/OrderLookupPrototype.jsx`
- `functions/ecommerce/createCheckoutSession.js`
- `functions/ecommerce/stripeWebhook.js`
- `functions/ecommerce/lookupOrder.js`
- `functions/ecommerce/submitSupportIssue.js`
- `functions/ecommerce/onOrderCreated.js`
- `functions/ecommerce/adminUpdateFulfillment.js`
- `functions/ecommerce/adminIssueRefund.js`
