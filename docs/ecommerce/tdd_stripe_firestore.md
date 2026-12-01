# Technical Design Document (TDD): Triya Designs Stripe E-Checkout & Firestore Fulfillment

**Status:** Draft v2 (Incorporating User Review & 4-Way Blind Audit)  
**Repository:** `triya-website` (Vite 8 + React 19 SPA) & `triya-admin` (Admin SPA) on a **Unified Firebase Project (`triya-designs`)**  
**Companion Docs:** [PRD](file:///C:/Users/ahari/.gemini/antigravity/brain/50f73027-f018-497a-83f0-23a297a002ab/prd_ecommerce_checkout.md) · [CUJs](file:///C:/Users/ahari/.gemini/antigravity/brain/db9866a6-31b1-4d12-8031-ff7b9989d2fd/cuj_walkthroughs.md) · [Legal & Tax Plan](file:///C:/Users/ahari/.gemini/antigravity/brain/db9866a6-31b1-4d12-8031-ff7b9989d2fd/legal_considerations_and_plan.md) · [Risk Register](file:///C:/Users/ahari/.gemini/antigravity/brain/db9866a6-31b1-4d12-8031-ff7b9989d2fd/risk_register_and_mitigations.md)

---

## 1. System Architecture Overview

### 1.1 Build-vs-Buy & Stack Decision
- **Why Custom on Firebase (vs. Shopify Basic \$39/mo):** At Phase 1 launch volume, \$0/mo fixed platform overhead beats \$468/yr on Shopify while validating direct-checkout demand alongside Etsy/Amazon. We already own the `triya-website` + `triya-admin` ecosystem with zero platform lock-in. Revisit Shopify only if direct sales consistently exceed ~\$2k–\$3k/mo and Trisha needs native Instagram/TikTok Shop sync or complex multi-carrier label automation.
- **Why Unified Single Firebase Project (`triya-designs`):** Previously `triya-admin` lived in a separate Firebase project and relied on a static `service-account.json` key in `functions/` to replicate `quotes`. Unifying `triya-admin` into `triya-designs` (as a **second Firebase Hosting site** — e.g., `admin.triyadesigns.com`) eliminates:
  1. Static service-account JSON keys in Cloud Functions.
  2. Cross-project Firebase Auth `aud`/`iss` token verification mismatches.
  3. Dual-write split-brain on orders, refunds, disputes, and DSAR deletions.
- **Social Link Previews (Vite SPA OpenGraph Gap):** Because a Vite SPA serves a single `index.html`, we include a lightweight Cloud Function (`ogMetaRenderer`) via Firebase Hosting rewrite on `/product/:sku` so shared Instagram/WhatsApp/iMessage links unfurl the real product photo, title, and price.

```mermaid
flowchart TD
    subgraph Hosting ["Firebase Hosting (Unified Project: triya-designs)"]
        Shop["Site 1: triyadesigns.com<br/>Storefront SPA (React 19 + BrowserRouter)"]
        AdminUI["Site 2: admin.triyadesigns.com<br/>triya-admin SPA (Firebase Auth Admin)"]
    end

    subgraph Functions ["Firebase Cloud Functions v2 (Node 20 + Zod Validation)"]
        FnOG["GET /product/:sku (ogMetaRenderer)<br/>Dynamic OpenGraph tags for Instagram/iMessage"]
        FnCheckout["POST /createCheckoutSession<br/>(App Check + Rate Limit + Price/Stock Check)"]
        FnWebhook["POST /stripeWebhook<br/>(req.rawBody + Atomic Idempotency)"]
        FnSummary["GET /getOrderSummary<br/>(24h TTL Sanitized Receipt)"]
        FnLookup["POST /lookupOrder<br/>(App Check + IP & Order Rate Limit)"]
        FnSupport["POST /submitSupportIssue<br/>(App Check + Strict Rate Limit + PII Scrubber)"]
        FnQuote["POST /submitB2BQuote<br/>(App Check + Rate Limit + Storage URL Check)"]
        FnFulfill["POST /adminUpdateFulfillment<br/>(Firebase Admin Auth + State Guards)"]
        FnRefund["POST /adminIssueRefund<br/>(Tx Balance Check + UUID Idempotency)"]
        FnDSAR["POST /adminAnonymizeCustomer<br/>(DSAR PII Scrubbing)"]
        FnTrigger["Firestore Trigger: onOrderCreated<br/>(Idempotent CRM + FCM Push + Resend Emails)"]
        FnCron["Scheduled Daily: checkOverdueOrders<br/>(FTC 16 CFR 435 SLA Alert)"]
    end

    subgraph Stripe ["Stripe (PCI DSS v4.0 SAQ-A Isolated)"]
        StripeCheckout["Stripe Hosted Checkout<br/>(US Shipping + Shipping Tax + Clickwrap ToS + Promo Codes)"]
        StripeEvents["Stripe Webhook Dispatcher"]
    end

    subgraph Data ["Firestore (Single Source of Truth: triya-designs)"]
        FS_Products[("products/{sku}")]
        FS_Intents[("checkout_intents/{intentId}<br/>(7-day TTL)")]
        FS_Orders[("orders/{orderId}<br/>(Paid Orders Only)")]
        FS_Customers[("customers/{emailHmac}<br/>+ subcollections: files/, notes/")]
        FS_Events[("processed_stripe_events/{eventId}<br/>(90-day TTL)")]
        FS_Support[("support_tickets/{ticketId}<br/>(180-day TTL)")]
        FS_Devices[("metadata/admin_devices (FCM)")]
    end

    Shop -->|"Read active catalog"| FS_Products
    Shop -->|"1. Submit {sku, variantId, qty, note}"| FnCheckout
    FnCheckout -->|"2. Verify variant price & stock"| FS_Products
    FnCheckout -->|"3. Create CheckoutIntent"| FS_Intents
    FnCheckout -->|"4. Create Session (intentId only)"| StripeCheckout
    StripeCheckout -->|"5a. Redirect buyer"| Shop
    Shop -->|"Fetch 24h sanitized receipt"| FnSummary
    StripeCheckout -->|"5b. Signed event"| StripeEvents
    StripeEvents -->|"6. Verify sig & payment_status=='paid'"| FnWebhook
    FnWebhook -->|"7. Atomic tx: lock event, create paid Order, dec variant stock"| FS_Events
    FnWebhook --> FS_Orders
    FnWebhook --> FS_Products
    FS_Orders -->|"8. onDocumentCreated"| FnTrigger
    FnTrigger -->|"9a. FCM Push"| FS_Devices
    FnTrigger -->|"9b. Idempotent CRM Upsert"| FS_Customers
    AdminUI -->|"Direct Auth + Read"| FS_Orders
    AdminUI -->|"Mutations"| FnFulfill
    AdminUI -->|"Refunds"| FnRefund
```

### 1.2 Core Architectural Principles
1. **PCI DSS v4.0 SAQ-A Minimization:** Zero card inputs in our SPA or Functions. All payment collection happens on **Stripe Hosted Checkout**, reinforced by strict HTTP security headers (`CSP`, `HSTS`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`) in `firebase.json`.
2. **Integer Cents Everywhere:** All monetary values are non-negative integers in USD cents (`priceCents`, `subtotalCents`, `shippingCents`, `taxCents`, `discountCents`, `grandTotalCents`).
3. **Make Impossible States Unrepresentable (TypeScript + Zod):** Shared schemas in `shared/schemas/` use strict **Enums** and **Discriminated Unions (`oneof`-style)** validated at runtime by **Zod** across Cloud Functions, the SPA, and migration scripts.
4. **Separate `checkout_intents` from `orders`:** Unpaid checkout attempts live in `checkout_intents/{intentId}` (auto-deleted via native 7-day Firestore TTL). `orders/{orderId}` is **only created when payment succeeds**, guaranteeing every order has non-null required customer/shipping fields and never leaks unpaid carts into Trisha's `To Pack` queue.
5. **Fast Webhook Ack + Async Side Effects:** `stripeWebhook` executes one atomic Firestore transaction and returns HTTP `200` immediately. Emails, FCM pushes, and CRM updates run asynchronously in `onOrderCreated`.
6. **Router Migration (`HashRouter` → `BrowserRouter`):** Enables clean `/order/success?session_id=...` redirects without hash collisions (with a root hash-redirect fallback for legacy `#/business` links).

---

## 2. Shared Enums & Firestore Data Model (TypeScript + Zod)

All enums below are defined once in `shared/schemas/enums.ts` (serialized as uppercase string constants in Firestore, validated strictly via `z.nativeEnum(...)` / `z.enum(...)`).

```typescript
export enum Currency { USD = "USD" }
export enum MarketplacePlatform { ETSY = "ETSY", AMAZON = "AMAZON", MICHAELS = "MICHAELS" }
export enum ListingFormat { PHYSICAL = "PHYSICAL", DIGITAL = "DIGITAL" }
export enum PaymentStatus {
  PAID = "PAID",
  PARTIALLY_REFUNDED = "PARTIALLY_REFUNDED",
  REFUNDED = "REFUNDED",
  DISPUTED = "DISPUTED",
}
export enum FulfillmentStatus {
  NEW = "NEW",
  PACKED = "PACKED",
  SHIPPED = "SHIPPED",
  DELIVERED = "DELIVERED",
  CANCELLED = "CANCELLED",
}
export enum ShippingCarrier { USPS = "USPS", UPS = "UPS", FEDEX = "FEDEX", DHL = "DHL", OTHER = "OTHER" }
```

### 2.1 `products/{sku}` (Variant-First + Discriminated Unions)
- **Normalized Media:** `media[]` is the single source of truth for all product photos; variants reference `mediaId` (no duplicate URLs across `optionGroups` and `variants`).
- **Per-Variant Inventory & Explicit Pricing:** Every product has at least 1 variant (single-option items have 1 default variant). Stock and explicit `priceCents` live on each variant so depleting *Gold Glitter* never oversells while *Silver* remains available, and explicit prices prevent delta-drift during migrations.
- **Encapsulated `directCheckout`, `specifications`, `compliance`, and `externalListings`:** `directCheckout` is an optional capability alongside `externalListings[]` (so any product can offer direct checkout, any combination of external marketplaces, or both — with zero impossible states like direct-checkout-enabled without variants or `stockCount` on a `MADE_TO_ORDER` item).

```typescript
export type VariantFulfillment =
  | { mode: "IN_STOCK"; stockCount: number; lowStockThreshold: number; leadTimeText: string }
  | { mode: "MADE_TO_ORDER"; leadTimeText: string };

export interface DirectCheckoutConfig {
  optionNames: string[];                      // e.g. ["Color", "Pack Size"] (empty for single-option SKU)
  variants: Array<{
    id: string;                               // e.g. "gold-glitter_100-pieces" or "default"
    label: string;                            // e.g. "Gold Glitter · 100 Pieces"
    optionValues: Record<string, string>;     // Display map: { Color: "Gold Glitter", "Pack Size": "100 Pieces" }
    unitQuantity?: { count: number; unit: string }; // Optional structured qty (e.g. { count: 100, unit: "pieces" }) for per-unit cost/margin math
    priceCents: number;                       // Authoritative positive integer price in USD cents
    weightGrams?: number;                     // Optional weight for future tiered shipping
    mediaId?: string;                         // References ProductDoc.media[].id
    swatchColor?: string;                     // Optional hex swatch for UI picker
    active: boolean;
    fulfillment: VariantFulfillment;          // Per-variant IN_STOCK (with stockCount) or MADE_TO_ORDER
  }>;
  personalization?: {                         // Present iff item accepts shopper customization
    prompt: string;
    maxLengthChars: number;                   // Default: 140
    required: boolean;
  };
}

export interface ExternalListing {
  platform: MarketplacePlatform;              // Extensible enum (ETSY, AMAZON, MICHAELS, ...)
  listingId?: string;                         // External ID for Sheet migration & deduping
  url: string;
  format: ListingFormat;                      // PHYSICAL or DIGITAL
  label?: string;                             // e.g. "Prefer to DIY? Get the digital file on Etsy"
}

export interface ProductDoc {
  sku: string;                                // Document ID, e.g. "TR-CONF-NAME"
  title: string;
  subtitle: string;
  active: boolean;                            // false = archived/hidden from storefront
  badge?: "Best Seller" | "Trending" | "New" | null;
  tags: string[];

  media: Array<{                              // Single source of truth for all images
    id: string;
    url: string;
    alt: string;
    isPrimary?: boolean;
  }>;

  directCheckout?: DirectCheckoutConfig;      // Present iff purchasable directly on triyadesigns.com
  externalListings: ExternalListing[];        // Unified marketplace links, listing IDs & digital companion links

  specifications?: {                          // Physical/product attributes (separate from legal/tax compliance)
    netWeight?: string;                       // e.g. "1 fl oz (30 mL)"
    dimensions?: string;
    materialsOrIngredients?: string;          // e.g. INCI ingredient list for topical oils or cardstock spec
  };

  compliance: {                               // Strictly tax, return-policy & safety metadata
    stripeTaxCode: string;                    // Default "txcd_99999999"; topical oils use cosmetic tax code
    isFinalSale: boolean;                     // True for custom/personalized items
    safetyWarnings?: string;                  // e.g. "External use only" / "Keep away from small children"
  };

  merchandising?: {                           // Generic storefront sorting (channel sales live in product_stats/{sku})
    sortScore?: number;
    featuredRank?: number;
  };

  createdAt: FirebaseFirestore.Timestamp;
  updatedAt: FirebaseFirestore.Timestamp;
}
```

### 2.2 `checkout_intents/{intentId}` (Pre-Payment Ephemeral State, 7-Day TTL)
Stores validated cart items and server-computed totals **before** redirecting to Stripe Hosted Checkout. Auto-deleted by Firestore TTL (`expiresAt`) after 7 days if abandoned. Never visible in `triya-admin`'s `To Pack` queue.

```typescript
export interface CheckoutIntentDoc {
  intentId: string;
  stripeSessionId: string;
  status: "OPEN" | "CONVERTED" | "EXPIRED";
  currency: Currency;
  subtotalCents: number;
  shippingCents: number;
  items: OrderLineItemSnapshot[];             // Server-validated snapshot (price, title, media, variant)
  gift?: { message?: string };                // Present iff marked as a gift
  policyVersion: string;                      // e.g. "2026-11-v1"
  createdAt: FirebaseFirestore.Timestamp;
  expiresAt: FirebaseFirestore.Timestamp;     // Firestore native TTL field (createdAt + 7 days)
}
```

### 2.3 `orders/{orderId}` (Paid Orders Only — Zero Nullable Customer Fields)
Created **atomically inside `stripeWebhook`** when `checkout.session.completed` confirms `payment_status === "paid"`. Because it only exists for paid orders, customer, shipping, and consent fields are **strictly required (non-null)**.

- **`orderId` vs. `orderNumber`:** `orderId` is the unguessable internal Firestore PK (`ord_...`); `orderNumber` is a **random Crockford Base32** display code (`TR-26-K7M9P`, 6–7 chars from 32 unambiguous symbols — zero counter contention, zero gaps on abandoned carts, un-enumerable on `/order/lookup`).
- **No Redundant `status` Field:** State is represented cleanly by `(paymentStatus, fulfillmentStatus)` — UI badges derive directly from this pair.
- **Immutable `items[]` Snapshot:** Preserves exact `title`, `imageUrl`, `variantLabel`, `unitPriceCents`, and `personalizationNote` at purchase time even if the catalog SKU is later edited or archived.
- **`shipments[]` Array:** Supports both single-box and split/partial shipments cleanly.

```typescript
export interface OrderLineItemSnapshot {
  sku: string;
  title: string;
  imageUrl: string;
  variantId: string;
  variantLabel: string;
  personalizationNote?: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  isFinalSale: boolean;
}

export interface Shipment {
  shipmentId: string;
  carrier: ShippingCarrier;
  trackingNumber: string;
  trackingUrl: string;                        // Always generated server-side from carrier allowlist
  itemSkus?: string[];                        // Optional subset for split shipments
  shippedAt: FirebaseFirestore.Timestamp;
  deliveredAt?: FirebaseFirestore.Timestamp;
}

export interface OrderDoc {
  orderId: string;                            // Internal PK
  orderNumber: string;                        // Random Crockford Base32, e.g. "TR-26-K7M9P"
  paymentStatus: PaymentStatus;
  fulfillmentStatus: FulfillmentStatus;       // Starts at NEW (only paid orders exist here)

  // Required Buyer & Shipping Info (non-null; populated from verified Stripe Session)
  customerEmail: string;
  customerEmailNormalized: string;
  customerEmailHmac: string;                  // HMAC-SHA256(normalizedEmail, SECRET_PEPPER) -> customers/{id}
  customerName: string;
  customerPhone?: string;
  shippingAddress: {
    recipientName: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: "US";
  };

  // Financials (all integer USD cents)
  currency: Currency;
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;                           // session.total_details.amount_tax (includes shipping tax)
  discountCents: number;                      // session.total_details.amount_discount (promo codes)
  grandTotalCents: number;
  refundedCents: number;

  items: OrderLineItemSnapshot[];
  gift?: { message?: string };                // Present iff gift order -> packing slip auto-hides prices

  // Legal / Chargeback Evidence
  tosAcceptedAt: FirebaseFirestore.Timestamp;
  policyVersion: string;
  promisedShipByDate: FirebaseFirestore.Timestamp; // Derived from max leadTimeText for FTC 16 CFR 435 alerts

  // Fulfillment & Audit
  shipments: Shipment[];
  fulfillmentEvents: Array<{
    type: "PAID" | "PACKED" | "SHIPPED" | "DELIVERED" | "DELAY_NOTICED" | "REFUNDED" | "CANCELLED" | "DISPUTED" | "OVERSELL_FLAGGED";
    label: string;
    note?: string;
    actor: string;                            // "stripe_webhook" | admin email
    at: number;
  }>;
  needsInventoryReview: boolean;
  delayNoticeSentAt?: FirebaseFirestore.Timestamp;

  // Stripe Cross-References
  stripeSessionId: string;
  stripePaymentIntentId: string;
  stripeCustomerId?: string;

  createdAt: FirebaseFirestore.Timestamp;
  paidAt: FirebaseFirestore.Timestamp;
  updatedAt: FirebaseFirestore.Timestamp;
  receiptAccessExpiresAt: FirebaseFirestore.Timestamp; // paidAt + 24h for getOrderSummary TTL
}
```

### 2.4 `customers/{emailHmac}` (Idempotent CRM Index + Subcollections)
- **Keyed by HMAC-SHA256** (`HMAC(customerEmailNormalized, CRM_HMAC_PEPPER)` in Secret Manager) — not unsalted SHA-256.
- **No Unbounded Arrays (Avoids 1MB Doc Limit):** Order history is queried via `orders` index `(customerEmailNormalized, createdAt DESC)`. Uploaded B2B files and merchant notes live in subcollections `customers/{emailHmac}/files/{fileId}` and `customers/{emailHmac}/notes/{noteId}`.
- **Idempotent Ledger:** Tracks `countedOrderIds` / `countedRefundIds` (or transactionally checks an `appliedEvents` subcollection) so `onOrderCreated` retries never double-count `orderCount` or `lifetimeSpendCents`, and `charge.refunded` accurately decrements net spend.
- **Gift Privacy:** Recipient `shippingAddress` from gift orders is **never** written to `customers/{emailHmac}`.

### 2.5 Ephemeral & Support Collections (With Native Firestore TTLs)
- **`processed_stripe_events/{eventId}`:** `{ eventId, type, orderId, processedAt, expiresAt (+90d TTL) }`. Server SDK only.
- **`support_tickets/{ticketId}`:** `{ ticketId, email?, message (1–2000 chars), status: "OPEN" | "RESOLVED", diagnostics (strict allowlist + regex PII scrubber), createdAt, expiresAt (+180d TTL once resolved) }`.
- **`rate_limits/{key}`:** Fixed-window counters keyed by hashed IP / `orderNumber` with short TTL (`expiresAt +1h`) for durable rate limiting across stateless Cloud Functions v2 instances.

### 2.6 Required Composite Indexes (`firestore.indexes.json`)
- `orders`: `(fulfillmentStatus ASC, createdAt DESC)`
- `orders`: `(stripePaymentIntentId ASC)`
- `orders`: `(stripeSessionId ASC)`
- `orders`: `(orderNumber ASC, customerEmailNormalized ASC)`
- `orders`: `(customerEmailNormalized ASC, createdAt DESC)`
- `orders`: `(fulfillmentStatus ASC, promisedShipByDate ASC)` — for daily FTC `checkOverdueOrders` scan.

---

## 3. Order State Machine & Transition Guards

```mermaid
stateDiagram-v2
    [*] --> NEW: stripeWebhook (payment_status == paid)
    NEW --> PACKED: Admin marks packed
    NEW --> SHIPPED: Admin fast-track adds shipment
    PACKED --> SHIPPED: Admin adds shipment
    SHIPPED --> DELIVERED: Admin marks delivered (Phase 2: carrier webhook)

    NEW --> CANCELLED: Full refund before ship
    PACKED --> CANCELLED: Full refund before ship
```

**Strict Server Transition Guards (`adminUpdateFulfillment`):**
- Disputed orders (`paymentStatus === DISPUTED`) are **locked** — `adminUpdateFulfillment` rejects `PACKED` or `SHIPPED` transitions with HTTP `409` so Trisha never ships a disputed order.
- Moving to `SHIPPED` (from `NEW` or `PACKED`) requires valid `ShippingCarrier` enum + trimmed alphanumeric `trackingNumber` (5–64 chars); `trackingUrl` is always generated server-side.
- Moving to `DELIVERED` requires current `fulfillmentStatus === SHIPPED`.
- **Pre-Ship Cancellation Restock Policy:** When a full refund occurs before shipment (`NEW` or `PACKED`), `adminIssueRefund` accepts an explicit `restockInventory: boolean` flag (default `true` for non-personalized `IN_STOCK` variants, `false` for personalized/custom items) and increments `variant.fulfillment.stockCount` atomically.

---

## 4. Cloud Functions v2 API Contracts

All secrets (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `CRM_HMAC_PEPPER`) live in **Firebase Secret Manager** (`defineSecret()`). Public HTTPS functions enforce **Firebase App Check**, strict CORS allowlist (excluding `localhost` in production), `maxInstances` caps, and durable rate limiting.

| Function | Trigger / Auth | Responsibility |
|---|---|---|
| `ogMetaRenderer` | HTTPS GET (`/product/:sku`, Hosting rewrite) | Reads active `products/{sku}` and injects dynamic `og:title`, `og:image`, `og:description`, and price meta tags into `index.html` for Instagram/WhatsApp/iMessage previews. |
| `createCheckoutSession` | HTTPS POST (Public + App Check + IP Rate Limit, `maxInstances: 10`) | Validates Zod payload (1–25 items, qty 1–20, note ≤ `maxLengthChars`, optional `gift`). Fetches `products/{sku}`, asserts `active`, `directCheckout` present, `variant.active`, `unitPriceCents > 0`, and `stockCount >= qty` for `IN_STOCK` variants. Creates `checkout_intents/{intentId}` (7d TTL). Creates Stripe Checkout Session with: `shipping_address_collection: { allowed_countries: ['US'] }`, explicit `shipping_options` (`tax_code: 'txcd_92010001'`, `tax_behavior: 'exclusive'`), `automatic_tax: { enabled: true }`, `consent_collection: { terms_of_service: 'required' }`, `allow_promotion_codes: true`, `expires_at: +30m`. Returns `{ checkoutUrl }`. |
| `stripeWebhook` | HTTPS POST (Stripe Sig via `req.rawBody` — **no JSON body-parser middleware**) | Verifies `stripe.webhooks.constructEvent(req.rawBody, sig, secret)`. Single atomic Firestore transaction: checks/writes `processed_stripe_events/{event.id}` (90d TTL). On `checkout.session.completed`: asserts `session.payment_status === 'paid'`, `currency === 'usd'`, and `amount_subtotal === intent.subtotalCents`; generates random Crockford Base32 `orderNumber`; decrements per-variant `stockCount` (clamping to `0` + `needsInventoryReview: true` on concurrent oversell); creates `orders/{orderId}`; marks intent `CONVERTED`. Handles `checkout.session.expired` (marks intent `EXPIRED`), `charge.refunded` (updates `refundedCents`/`paymentStatus`, cancels if unshipped & full refund, adjusts CRM spend), and `charge.dispute.created` (sets `DISPUTED` + urgent alert). Returns `200` immediately. |
| `getOrderSummary` | HTTPS GET (`?session_id=cs_...`, Public + `Referrer-Policy: no-referrer`) | Returns sanitized receipt only (orderNumber, fulfillmentStatus, items, totals, first name + city/state — never street address, email, or Stripe internals). Returns `{ status: 'confirming' }` if intent is `OPEN`. **Expires 24 hours after `paidAt`** (`410 Gone`, directing buyer to `/order/lookup`). |
| `lookupOrder` | HTTPS POST (Public + App Check + IP & per-`orderNumber` Rate Limit) | Matches `{ orderNumber, email }`, returns sanitized status, shipments, and items (never full street address; masks recipient details on gift orders). Generic `404` on mismatch. |
| `submitSupportIssue` | HTTPS POST (Public + App Check + Strict Rate Limit: 3/IP/hr) | Zod-validates `message` (1–2000 chars) and optional `email`; scrubs emails, phones, and query strings from `recentErrors` & `route`; **always persists `support_tickets/{ticketId}` to Firestore** (surfaced in `triya-admin`'s Support Inbox with unread badge so zero genuine reports are ever lost); sends alert email to `support@triyadesigns.com` with a **20/day email circuit breaker** (sending 1 digest warning when hit) so abuse can never exhaust Resend's 100/day free tier and block order emails. |
| `submitB2BQuote` | HTTPS POST (Public + App Check + IP Rate Limit) | Replaces direct client writes to `quotes/` (see §5.3). Validates schema, verifies any `uploadedFiles[].storageUrl` belongs to `triya-designs` Firebase Storage, writes `quotes/{quoteId}`, and triggers FCM alert. |
| `adminUpdateFulfillment` | HTTPS POST (Firebase ID Token + `isAdmin()`) | Enforces transition guards (blocks `DISPUTED`), appends `Shipment` (server-generated `trackingUrl`) or `notes/` subcollection entry, supports 1-click **FTC Delay Notice** (`DELAY_NOTICED`), and triggers idempotent buyer shipping/delay email. |
| `adminIssueRefund` | HTTPS POST (Firebase ID Token + `isAdmin()`) | Runs Firestore transaction checking `amount <= (grandTotalCents - refundedCents)` and recording a pending refund lock; calls `stripe.refunds.create()` with a **client-generated UUID idempotency key**; optionally restocks non-personalized `IN_STOCK` variant on pre-ship full refund. Final state committed by `charge.refunded` webhook. |
| `adminAnonymizeCustomer` | HTTPS POST (Firebase ID Token + `isAdmin()`) | DSAR deletion workflow: scrubs PII (name, email, phone, street address, notes) across `orders`, `customers/{emailHmac}`, and `support_tickets` while retaining anonymized financial/tax totals for statutory recordkeeping. |
| `onOrderCreated` | Firestore `onDocumentCreated("orders/{orderId}")` | Idempotently updates `customers/{emailHmac}` CRM totals, sends FCM push to `metadata/admin_devices`, and sends **Buyer Order Confirmation** + **Trisha New-Order Alert** (`trisha@triyadesigns.com`) via Resend with deterministic `Idempotency-Key` headers. |
| `checkOverdueOrders` | Cloud Scheduler (Daily 9am local) | Queries `orders` where `fulfillmentStatus in [NEW, PACKED]` and `promisedShipByDate <= now + 24h`; sends Trisha an FCM/email reminder so she can ship or send an FTC-compliant delay notice. |

---

## 5. Security, Privacy & `firestore.rules`

### 5.1 Unified `firestore.rules` (`triya-designs`)
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Industry-standard Firebase Custom Claim (`admin: true`, set only via Admin SDK)
    // + verified email (with MFA enabled on admin Google accounts).
    function isAdmin() {
      return request.auth != null
        && request.auth.token.email_verified == true
        && request.auth.token.admin == true;
    }

    // Storefront Catalog: public read for active items only; admin write validated
    match /products/{sku} {
      allow read: if resource.data.active == true || isAdmin();
      allow write: if isAdmin()
        && request.resource.data.sku == sku
        && request.resource.data.title is string
        && request.resource.data.active is bool;
    }

    // Paid Orders: admin read only; ALL mutations via Cloud Functions
    match /orders/{orderId} {
      allow read: if isAdmin();
      allow write: if false;
    }

    // Customer CRM + subcollections: admin read only
    match /customers/{emailHmac}/{document=**} {
      allow read: if isAdmin();
      allow write: if false;
    }

    // Server-only internal collections
    match /checkout_intents/{id} { allow read, write: if false; }
    match /processed_stripe_events/{id} { allow read, write: if false; }
    match /rate_limits/{id} { allow read, write: if false; }

    // Support Tickets & Admin Devices
    match /support_tickets/{id} { allow read: if isAdmin(); allow write: if false; }
    match /metadata/admin_devices { allow read, write: if isAdmin(); }

    // Legacy B2B Collections (Hardened — see §5.3)
    match /quotes/{id} { allow read: if isAdmin(); allow write: if false; }
    match /mail/{id} { allow read, write: if false; }
  }
}
```

### 5.2 HTTP Security Headers (`firebase.json`) & Privacy Controls
- **Hosting Headers:** Configure `Content-Security-Policy` (allowlisting Stripe, Firebase, Resend/GA4 domains), `Strict-Transport-Security`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`.
- **Input & Export Sanitization:** HTML-escape all user strings (`customerName`, `personalizationNote`, `gift.message`, `support_tickets.message`) before email rendering. Neutralize CSV formula injection (prefix cells starting with `=`, `+`, `-`, `@`, `\t`, `\r` with `'`) in `triya-admin` CSV exports, and omit buyer/recipient street addresses from accounting exports.
- **Analytics & Local Storage Privacy:** Check `navigator.globalPrivacyControl` before initializing GA4; strip `session_id` from GA4 `page_location`; never send raw `orderNumber` as GA4 `transaction_id` (use a one-way hashed/opaque ID); clear `personalizationNote` from `localStorage` on checkout completion.
- **DNS Auth:** Require **SPF, DKIM, and DMARC (`p=quarantine` → `p=reject`)** on `triyadesigns.com`.

### 5.3 Hardening Legacy `quotes/` & `mail/` Collections (Zero-Downtime Dark Launch)
- **Problem:** Existing `firestore.rules` allowed unauthenticated `create: if true` on both `mail/` (open email relay / spam abuse) and `quotes/` (unvalidated storage flooding + untrusted `uploadedFiles[].storageUrl` injection).
- **Zero-Downtime Cutover Strategy:**
  1. During Milestones 1–4, **keep the legacy `triya-admin` Firebase project completely untouched** so Trisha's live B2B quote workflow has zero disruption.
  2. Deploy the new unified `admin.triyadesigns.com` (Hosting Site 2 in `triya-designs`) for **Retail Orders** + a **dark-launched B2B Quotes view** (since `quotes` already originate in `triya-designs`).
  3. **Pre-Deploy B2B Audit Gate:** Before locking `quotes/` behind `submitB2BQuote` (App Check + IP rate limit + Zod validation + Storage URL host verification) or retiring the old `triya-admin` project, run an explicit end-to-end audit & test of all live B2B quote forms, logo/file uploads, and Trisha's B2B FCM notifications.
  4. Only after Trisha verifies both Retail and B2B work cleanly on `admin.triyadesigns.com` (**Milestone 5B**) do we retire the old `triya-admin` project and delete `functions/service-account.json`.

---

## 6. Edge Cases & Failure Modes Matrix

| # | Scenario | Mitigation |
|---|---|---|
| 1 | **Duplicate Stripe Webhooks** | Atomic Firestore tx checks/writes `processed_stripe_events/{event.id}` (90d TTL) in the same tx as order creation & variant stock decrement. |
| 2 | **Async / Unpaid `checkout.session.completed`** | Assert `session.payment_status === 'paid'`, `currency === 'usd'`, and `amount_subtotal === intent.subtotalCents` before creating `orders/{orderId}`. |
| 3 | **Concurrent Oversell on Last Variant Unit** | Inside `stripeWebhook` tx, re-read `variant.fulfillment.stockCount`. If `< qty`, still create the paid order, clamp `stockCount` to `0`, set `needsInventoryReview: true`, append `OVERSELL_FLAGGED`, and alert Trisha (with 1-click FTC delay notice or refund). |
| 4 | **Abandoned Checkout** | Lives only in `checkout_intents` (marked `EXPIRED` on webhook, auto-deleted at 7d TTL). Never appears in `orders` or Trisha's `To Pack` queue. |
| 5 | **Buyer Lands on `/order/success` Before Webhook** | `getOrderSummary` checks `checkout_intents` and returns `{ status: 'confirming' }`; UI polls every 2s (up to 15s) with calm fallback. Receipt URL expires after 24h. |
| 6 | **Partial / Full Refunds & Concurrent Refund Clicks** | `adminIssueRefund` uses a Firestore tx balance check + per-action UUID idempotency key. `charge.refunded` webhook commits final `refundedCents`, `paymentStatus`, `CANCELLED` (if unshipped & full), and CRM net-spend adjustment. |
| 7 | **Stripe Dispute / Chargeback** | `charge.dispute.created` sets `paymentStatus: DISPUTED`, locks `adminUpdateFulfillment` against shipping, and sends urgent FCM + email alert. Evidence package includes `tosAcceptedAt`, `policyVersion`, `personalizationNote`, and tracking/delivery proof. |
| 8 | **Out-of-Order Webhooks** | `checkout.session.completed` checks if `paymentStatus` is already `REFUNDED`/`DISPUTED` before setting `PAID`. |
| 9 | **Support Spam Exhausting Resend 100/day Free Tier** | `submitSupportIssue` requires App Check + 3/IP/hr rate limit + 20/day email circuit breaker (tickets still saved to Firestore) so order emails are never blocked. |
| 10 | **Non-US Shipping Attempt** | Blocked inside Stripe Hosted Checkout (`allowed_countries: ['US']`); storefront + FAQ link international buyers to Etsy/Amazon. |

---

## 7. Email Notification Architecture (Resend)

- **Provider:** **Resend Free Tier** (3,000 emails/mo, 100/day) using `orders@triyadesigns.com` (`Reply-To: support@triyadesigns.com`), authenticated with **SPF, DKIM, and DMARC**.
- **Strictly Transactional (CAN-SPAM compliant):** Zero promotional upsells/coupons in transactional templates.
- **5 MVP Emails (all using deterministic `Idempotency-Key` headers & HTML-escaped inputs):**
  1. **Buyer Order Confirmation** (`onOrderCreated` — `order_confirm_${orderId}`): shows `orderNumber`, variants, `personalizationNote`, gift status, expected ship window.
  2. **Trisha New-Order Alert** (`onOrderCreated` — `admin_new_order_${orderId}`): sent to `trisha@triyadesigns.com` with personalization highlights and direct `triya-admin` link.
  3. **Buyer Order Shipped** (`adminUpdateFulfillment` — `order_shipped_${orderId}_${shipmentId}`): carrier, tracking #, server-generated **Track Package** button, optional note from Trisha.
  4. **Buyer Refund / Delay Notice** (`charge.refunded` / `adminUpdateFulfillment`): confirms refund amount or provides FTC-compliant revised ship date + free cancellation option.
  5. **Support Issue Alert** (`submitSupportIssue`, circuit-broken at 20/day): routed to `support@triyadesigns.com` with scrubbed diagnostics.

---

## 8. Comprehensive Testing Plan & Telemetry

- **Tooling:** **Vitest** + **React Testing Library** + **Playwright E2E** + **Firebase Emulator Suite** (`firestore`, `functions`, `auth`) + `@firebase/rules-unit-testing` + **Stripe CLI**.
- **Mandatory Automated Coverage:**
  - **Unit (100% on `shared/schemas/`, money, state machine, email & CSV modules):** Zod schema rejection of impossible states (e.g., `MADE_TO_ORDER` with `stockCount`, `priceCents <= 0`), integer-cent math & free-shipping boundary, per-unit cost math (`unitQuantity`), Crockford Base32 `orderNumber` format, HTML-escaping XSS payloads, CSV formula neutralization (`=CMD|...`), carrier tracking URL builder.
  - **Security Rules (`@firebase/rules-unit-testing`):** All collections & roles — verifying `admin: true` custom claim + `email_verified` gating, public `create` on `mail/` (and `quotes/` post-M5B) is **denied**, non-admin reads/writes on `orders`/`customers` are **denied**, and inactive products are hidden.
  - **Cloud Functions Integration (Emulators):** All endpoints — `createCheckoutSession` (rejects invalid/inactive variant, `qty > variant.stockCount`, passes `shipping_options` + `txcd_92010001` + `consent_collection` + `allow_promotion_codes`); `stripeWebhook` (invalid sig `400`, unpaid session ignored, duplicate event replay no-op, per-variant concurrent oversell sets `needsInventoryReview`, partial/full refund & dispute lock, out-of-order webhook); `getOrderSummary` (24h TTL returns `410`); `submitSupportIssue` (rate limit, Firestore persistence even when 20/day email circuit breaker triggers, PII scrubber); `adminIssueRefund` (concurrent/over-refund rejected); `adminAnonymizeCustomer` (PII scrubbed across collections).
  - **Playwright E2E Order Simulations with Visual Screenshots:** Automated end-to-end test suite against local Vite + Firebase Emulators simulating full buyer & admin journeys (personalized confetti purchase, 1-click single-option add, out-of-stock guard, `/order/lookup`, packing slip normal vs. gift mode, shipping tracking, refund + restock, Support Inbox). Saves step-by-step screenshots into `test-results/screenshots/` for visual review before each milestone sign-off.
  - **Pre-Deploy B2B Quote Audit:** Dedicated automated & manual regression check on existing B2B quote forms, file uploads, and Trisha's B2B FCM notifications before any `firestore.rules` or `quotes/` deployment.
  - **Lightweight Session Telemetry (Beyond GA4):** In addition to GPC-compliant GA4 funnel events, log lightweight, privacy-safe session funnel events (keyed by ephemeral per-tab `sessionId`, zero PII — filter clicks, variant photo switches, bag opens/abandons, checkout errors, FAQ opens) via either a tiny first-party structured logger or **PostHog Free Tier** (1M events/mo + optional session replays) to diagnose shopper drop-off.
  - **Manual Pre-Live Verification:** Stripe Test Mode E2E (including real Stripe Tax calculation on in-state vs. out-of-state US addresses), Inbox deliverability (Primary vs. Spam, SPF/DKIM/DMARC pass), and Instagram/iMessage OpenGraph link unfurl check.

---

## 9. Delivery Milestones & Trisha Demo Checkpoints

### Milestone 1 — Foundation, Shared Zod Schemas, Test Harness & Seeded Catalog *(Zero Impact on Live B2B)*
- Set up Vitest + React Testing Library + Playwright E2E (with screenshot output) + Firebase Emulators + `shared/schemas/` (TypeScript/Zod enums & discriminated unions).
- Provision Firebase Custom Claim (`admin: true`) script for Trisha & owner accounts, deploy `firestore.rules` (leaving existing `quotes/` live untouched until Milestone 5B), `firestore.indexes.json`, Firestore TTL policies, and `firebase.json` security headers.
- Seed 6–8 test SKUs using the v2 variant-first schema.
- **Trisha Demo Checkpoint:** Live Firestore-backed catalog preview + Playwright visual screenshot review.

### Milestone 2 — Real Stripe Checkout (Test Mode) & Bulletproof Webhook Pipeline
- Migrate `HashRouter` → `BrowserRouter` + add `ogMetaRenderer` for `/product/:sku`.
- Implement `createCheckoutSession` (`checkout_intents`, US-only, `shipping_options` + `txcd_92010001`, Stripe Tax, clickwrap ToS, promo codes), `stripeWebhook` (atomic idempotency, Crockford Base32 `orderNumber`, per-variant stock decrement + oversell guard, refunds, disputes), and 24h-TTL `getOrderSummary` + `/order/success`.
- **Trisha Demo Checkpoint:** Trisha places a Stripe Test Mode order on her phone (card + Apple Pay + back-button recovery + clickwrap check) and verifies receipt + Instagram link unfurl.

### Milestone 3 — Transactional Emails, Order Lookup, FAQ, Support Modal & Telemetry
- Resend integration (`onOrderCreated`: Buyer Confirmation + Trisha New-Order Alert + FCM Push + idempotent `customers/{emailHmac}` CRM upsert).
- `lookupOrder` + `/order/lookup`, `submitSupportIssue` (App Check + rate limit + PII scrubber + Firestore-first + 20/day email circuit breaker) + "Having Issues?" modal + FAQ & Legal Policy pages (ToS, Returns, Privacy).
- GA4 e-commerce events (GPC-compliant, stripped `session_id`, hashed `transaction_id`) + lightweight session telemetry.
- **Trisha Demo Checkpoint:** Verify Primary-inbox emails (SPF/DKIM/DMARC), FCM push, `/order/lookup`, and support modal end-to-end.

### Milestone 4 — Unified Retail Admin (`admin.triyadesigns.com`) + Dark-Launched B2B View
- Provision **Hosting Site 2** (`admin.triyadesigns.com`) inside `triya-designs` while **keeping the old `triya-admin` project live and untouched for B2B**.
- Backend: `adminUpdateFulfillment` (dispute lock, `shipments[]`, 1-click FTC Delay Notice), `adminIssueRefund` (balance-checked tx + UUID key + restock toggle), `adminAnonymizeCustomer`, and daily `checkOverdueOrders` cron.
- Admin UI (built via `triya_admin_handoff_spec.md`): `To Pack` queue, Copy Address, Printable Packing Slip (auto-hides prices when `gift` present), Tracking & Delay Notice forms, Support Inbox (backed by `support_tickets`), Customer CRM + subcollection Files/Notes, formula-safe CSV Export & Basic Stats (including Stripe fee net), Per-Variant Stock / Direct Checkout Toggle, and a **dark-launched B2B Quotes tab** reading directly from `triya-designs`.
- **Trisha Demo Checkpoint:** Full dry run (receive alert → print packing slip → ship → verify tracking email → test refund & restock → export CSV → Playwright E2E screenshot review).

### Milestone 5A — Sheet Migration, Legal Gate & Soft Launch (Stripe Live)
- `scripts/migrate-sheet-to-firestore.mjs` (`--dry-run` + Zod validation) for Phase 1 launch SKUs (pending Trisha's oils decision in [legal_considerations_and_plan.md](file:///C:/Users/ahari/.gemini/antigravity/brain/db9866a6-31b1-4d12-8031-ff7b9989d2fd/legal_considerations_and_plan.md)).
- Complete Pre-Live Legal/Tax/Security Gate + Step 0 (\$1 real live order + ship + full refund) + First 10 Live Orders Manual Sanity Check Protocol.
- **Trisha Demo Checkpoint:** Live \$1 smoke test green + sign-off to announce direct checkout!

### Milestone 5B — Zero-Downtime B2B Cutover & Old `triya-admin` Retirement
- Run the **Pre-Deploy B2B Quotes Audit & End-to-End Regression Test** (all B2B quote forms, file uploads, and FCM notifications).
- Route B2B quote submissions through `submitB2BQuote`, lock `quotes/` + `mail/` in `firestore.rules`, copy any remaining legacy B2B notes into `triya-designs`, confirm Trisha's B2B workflow works seamlessly on `admin.triyadesigns.com`, then retire the old `triya-admin` Firebase project and delete `functions/service-account.json`.

### Milestone 6 — Post-MVP Fast-Follows
- Auto-Delivered carrier tracking webhook (EasyPost/Shippo, ~\$0.01–\$0.02/order), retail personalization file uploads, in-app label purchasing, and "X people have this in cart".
