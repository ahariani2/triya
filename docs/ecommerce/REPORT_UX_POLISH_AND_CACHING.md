# Full Implementation Report: UX Polish & Caching Sprint

**Branch:** `feat/ux-polish-and-caching-sprint`  
**Base Branch:** `feat/ecommerce-checkout-m5-prep` (`c87ac39`)  
**Implementation Commit:** `ad344ad`  
**Date:** 2026-12-26  
**Scope:** Dec 25 Demo Review — Storefront UX, Checkout/Order Polish, and CDN Caching / Security Hardening

---

## 1. Executive Summary

All 9 storefront UX, checkout, and caching/security upgrades from the Dec 25 demo review have been implemented, unit-tested, Firestore-emulator-tested, linted, and built cleanly on `feat/ux-polish-and-caching-sprint`.

### Parallel-Branch & Live-Flow Safety Guarantees
- **Untouched (strictly isolated):**
  - `firestore.rules` (not modified)
  - `replicateQuoteToAdmin` in `functions/index.js` (not modified)
  - Live B2B `quotes/` and `mail/` flows (not modified)
  - `src/utils/analytics.js` and all telemetry files (left completely untouched for the parallel `feat/first-party-telemetry` branch — zero merge conflicts expected)

---

## 2. Detailed Feature Breakdown

### 1. 2-Column Mobile Browse Grid
- **Files:** `src/pages/BrowseHome.jsx`
- **Changes:**
  - Updated product grid container (`data-testid="product-grid"`) to `grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4`.
  - Switched card media frames to `aspect-square` with responsive badge sizing (`text-[9px] sm:text-[10px]`).
  - Stacked title and price vertically on `< sm` (`flex-col sm:flex-row`) so 2-line clamped sans-serif titles (`line-clamp-2`) remain crisp and readable on narrow mobile screens.
  - Increased mobile action button tap targets (`min-h-[38px] sm:min-h-[40px]`).

### 2. Fix `$0.00` Display on Marketplace-Only Digital Listings
- **Files:** `shared/schemas/product.js`, `functions/shared/schemas/product.js`, `src/services/catalogService.js`, `src/pages/BrowseHome.jsx`
- **Changes:**
  - Added optional `displayPriceCents: z.number().int().positive().optional()` to `ProductDocSchema`.
  - Exposed `displayPriceCents` and `isDigitalOnly` in `adaptProductDocForStorefront`.
  - Added `getMarketplacePriceLabel(product, { context })` in `BrowseHome.jsx`: when `directCheckoutEnabled` is `false` (e.g., `TR-DIGI-DESI`), cards display **`"Digital on Etsy"`** and modals display **`"See price on Etsy"`** (or formatted `displayPriceCents` if present). `$0.00` is never rendered.

### 3. Multi-Image Swipeable Product Gallery
- **Files:** `src/services/catalogService.js`, `src/pages/BrowseHome.jsx`
- **Changes:**
  - Exposed full `images: [{ id, url, alt, isPrimary }]` and per-variant `mediaId` from `adaptProductDocForStorefront`.
  - Upgraded the Product Detail modal viewer (`data-testid="product-modal-gallery"`) with:
    - Horizontal touch-swipe detection (`onTouchStart` / `onTouchEnd`, 40px threshold).
    - Previous / Next arrow buttons (`ChevronLeft`, `ChevronRight`).
    - Accessible dot indicators (`role="tablist"` / `role="tab"`).
    - Clickable thumbnail strip (`data-testid="product-modal-thumbnails"`) when `images.length > 1`.
    - Variant sync: clicking a variant swatch with a linked `mediaId` jumps the carousel to that image while still allowing free swiping/clicking across all photos.

### 4. Smart FAQ Pre-Screening / Deflection & Nonprofit Tax Exemption
- **Files:** `src/components/prototype/supportFaqTopics.js` (new), `src/components/prototype/SupportIssueModal.jsx`, `src/pages/FaqPage.jsx`
- **Changes:**
  - Added 5 pre-screening topics (`Order status / tracking`, `International shipping`, `Returns & final sale`, `Custom text typo / edit`, `Nonprofit (501(c)(3)) tax exemption`) plus live keyword matching (`matchSupportFaqTopic`).
  - Selecting a topic immediately renders the instant FAQ answer card (`data-testid="support-instant-faq"`) + self-service CTA (`/order/lookup`, `https://triyadesigns.etsy.com`, `/policies/returns`, `/faq`) *before* revealing the **"Send message to Trisha"** form.
  - Added a `"Did this help?"` bar with **`"Yes, all set"`** and **`"I still need help → Contact us"`** actions.
  - Added the **Nonprofit (501(c)(3)) Tax Exemption** FAQ entry on `/faq` explaining TX Form 01-339 for Texas nonprofits and clarifying that out-of-state nonprofits already pay `$0` sales tax at checkout.

### 5. Connected Order Status Timeline
- **Files:** `src/pages/OrderLookupPrototype.jsx`, `functions/ecommerce/lookupOrder.js`
- **Changes:**
  - Replaced the 4 separate status cards with a single connected progress stepper (`data-testid="order-status-timeline"`): **`Order Placed` → `In Production` → `Shipped` → `Delivered`**.
  - Horizontal stepper on `sm+` viewports and vertical connected timeline on mobile, showing completed sage-green checkmarks (`#1B4332`), active terracotta ring (`#B8725C`), and step timestamps.
  - Extended `lookupOrder.js` response with sanitized `createdAt`, `paidAt`, and `fulfillmentEvents: [{ type, at }]` (zero PII/actor leaks).

### 6. All-Numeric 10-Digit Order IDs (with Legacy Compatibility)
- **Files:** `shared/utils/orderNumber.js`, `shared/schemas/order.js`, `functions/shared/utils/orderNumber.js`, `functions/shared/schemas/order.js`, `tests/unit/orderNumber.test.js`, `tests/rules/ecommerce.m2.test.js`
- **Changes:**
  - Switched `generateOrderNumber()` to `YY` + 8 cryptographically random digits via `crypto.randomInt(0, 100_000_000)` (e.g., `2648192045`).
  - Exported `OrderNumberSchema` matching `/^(?:\d{10}|TR-\d{2}-[0-9A-HJKMNP-TV-Z]{6,7})$/` so existing legacy orders (e.g., `TR-26-TJX1X0`) remain valid and searchable.
  - Synced into `functions/shared/` via `npm run sync:shared`.

### 7. Estimated Delivery Date Range
- **Files:** `shared/utils/deliveryEstimate.js` (new), `functions/shared/utils/deliveryEstimate.js` (synced), `src/pages/OrderSuccess.jsx`, `functions/ecommerce/emailTemplates.js`, `tests/unit/deliveryEstimate.test.js` (new)
- **Changes:**
  - Added pure `computeEstimatedDeliveryRange({ items, shippingTier, orderDate })` and `addBusinessDays(startDate, businessDays)` (UTC calendar arithmetic skipping Sat/Sun).
  - Processing: `1–2` business days for `IN_STOCK`, `2–4` business days for `MADE_TO_ORDER` (takes max across all items in the order).
  - Transit: `3–5` business days `STANDARD`, `2–3` business days `EXPEDITED`.
  - Displays **`"Estimated Delivery: <Month Day> – <Month Day>"`** on `/order/success` (`data-testid="estimated-delivery-banner"`) and in the Buyer Order Confirmation email (`buildBuyerOrderConfirmationEmail`).

### 8. Bidirectional B2C ↔ B2B Switching
- **Files:** `src/components/Navbar.jsx` (paired with existing `/business` link in `src/components/retail/RetailNavbar.jsx`)
- **Changes:**
  - Added a `"Shop Retail"` link (`/browse`) and live Shopping Bag badge (`/browse?bag=1`, visible whenever `bagCount > 0`, synced via `PROTOTYPE_UPDATED_EVENT` and `storage`) to both desktop and mobile views of the B2B `/business` navbar.

### 9. CDN-Cached Catalog Endpoint, Admin CORS Allowlist & `maxInstances` Caps
- **Files:** `functions/ecommerce/getCatalog.js` (new), `functions/index.js`, `firebase.json`, `src/services/catalogService.js`
- **Changes:**
  - Created pure `handleGetCatalog({ db })` in `functions/ecommerce/getCatalog.js` querying active `products/`, validating via `ProductDocSchema`, sorting by `featuredRank` asc → `sortScore` desc → `title` asc, and setting `Cache-Control: public, max-age=300, s-maxage=600`.
  - Wired `fetchActiveCatalog()` in `src/services/catalogService.js` to fetch `/api/catalog` when `isLiveBackendEnabled()` is `true`, with graceful fallback to Firestore and then the local seed catalog.
  - Added `/api/catalog` → `getCatalog` rewrite in `firebase.json`.
  - Added strict `ADMIN_CORS_ORIGINS` (`['https://admin.triyadesigns.com', /^https:\/\/triya-designs.*\.web\.app$/, /^http:\/\/localhost:\d+$/]`) to `adminUpdateFulfillment`, `adminIssueRefund`, and `adminAnonymizeCustomer` in `functions/index.js`.
  - Added `maxInstances: 10` caps to all HTTP Cloud Functions in `functions/index.js` (`getCatalog`, `createCheckoutSession`, `stripeWebhook`, `getOrderSummary`, `lookupOrder`, `submitSupportIssue`, `ogMetaRenderer`, `adminUpdateFulfillment`, `adminIssueRefund`, `adminAnonymizeCustomer`).

---

## 3. Complete File Manifest (26 Files)

- **New Files (7):**
  - `functions/ecommerce/getCatalog.js`
  - `shared/utils/deliveryEstimate.js`
  - `functions/shared/utils/deliveryEstimate.js`
  - `src/components/prototype/supportFaqTopics.js`
  - `tests/unit/deliveryEstimate.test.js`
  - `tests/unit/uxPolishAndCaching.test.jsx`
  - `docs/ecommerce/REPORT_UX_POLISH_AND_CACHING.md`
- **Modified Files (19):**
  - `firebase.json`
  - `functions/index.js`
  - `functions/ecommerce/emailTemplates.js`
  - `functions/ecommerce/lookupOrder.js`
  - `shared/schemas/order.js` & `functions/shared/schemas/order.js`
  - `shared/schemas/product.js` & `functions/shared/schemas/product.js`
  - `shared/utils/orderNumber.js` & `functions/shared/utils/orderNumber.js`
  - `src/components/Navbar.jsx`
  - `src/components/prototype/SupportIssueModal.jsx`
  - `src/pages/BrowseHome.jsx`
  - `src/pages/FaqPage.jsx`
  - `src/pages/OrderLookupPrototype.jsx`
  - `src/pages/OrderSuccess.jsx`
  - `src/services/catalogService.js`
  - `tests/unit/orderNumber.test.js`
  - `tests/rules/ecommerce.m2.test.js`

---

## 4. Verification Results

| Check | Command | Result |
|---|---|---|
| Shared Sync | `npm run sync:shared` | **PASS** — `shared/` synced cleanly into `functions/shared/` |
| Unit & Component Tests | `npm test` | **PASS — 87/87 passed** across 19 test files |
| Firestore Rules & Emulator Tests | `npm run test:rules` | **PASS — 26/26 passed** across 6 Firestore Emulator suites |
| ESLint | `npm run lint` | **PASS — 0 errors** (5 pre-existing warnings in untouched `Hero.jsx` & `ProductBrowser.jsx`) |
| Production Build | `npm run build` | **PASS — 0 errors** (`vite build` clean) |
| Cloud Functions Syntax | `node -c functions/index.js` | **PASS** |

---

## 5. Master Thread Merge & Deploy Checklist
1. Merge `feat/ux-polish-and-caching-sprint` into `feat/ecommerce-checkout-m5-prep` (and merge parallel `feat/first-party-telemetry` cleanly — zero overlapping files with `src/utils/analytics.js`).
2. Re-run `npm run sync:shared && npm test && npm run test:rules && npm run lint && npm run build` after merge.
3. Deploy updated Cloud Functions (`getCatalog` + updated HTTP functions with `maxInstances: 10` & Admin CORS allowlist) and Hosting (`firebase.json` `/api/catalog` rewrite) to Preview Channel or production when ready.
4. Update `docs/ecommerce/PROGRESS_LOG.md` on `feat/ecommerce-checkout-m5-prep` once merged.
