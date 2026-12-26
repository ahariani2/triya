# UX Polish & Caching Sprint Report (`feat/ux-polish-and-caching-sprint`)

**Date:** 2026-12-25  
**Base Branch:** `feat/ecommerce-checkout-m5-prep` (`c87ac39`)  
**Target Branch:** `feat/ux-polish-and-caching-sprint`  

---

## Summary of Implemented Upgrades

### 1. 2-Column Mobile Browse Grid (`src/pages/BrowseHome.jsx`)
- Upgraded the storefront product grid from single-column on mobile to a crisp **2-column mobile grid** (`grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4`).
- Switched card media containers to uniform `aspect-square` frames with tightened mobile badge sizing, stacked mobile title/price alignment, 2-line clamped sans-serif titles (`line-clamp-2`), and comfortable mobile tap targets (`min-h-[38px] sm:min-h-[40px]`).

### 2. Marketplace-Only Digital Listing Price Fix (`src/services/catalogService.js`, `src/pages/BrowseHome.jsx`, `shared/schemas/product.js`)
- Added optional `displayPriceCents` to `ProductDocSchema` and surfaced `displayPriceCents` and `isDigitalOnly` in `adaptProductDocForStorefront`.
- Eliminated `$0.00` rendering on marketplace-only digital listings (e.g., `TR-DIGI-DESI`): cards now render **`"Digital on Etsy"`** and the product modal renders **`"See price on Etsy"`** (or formatted `displayPriceCents` if provided).

### 3. Multi-Image Swipeable Product Gallery (`src/pages/BrowseHome.jsx`, `src/services/catalogService.js`)
- Exposed the normalized `images: [{ id, url, alt, isPrimary }]` array and variant `mediaId` from `adaptProductDocForStorefront`.
- Upgraded the Product Detail modal image viewer with:
  - Touch-swipeable horizontal navigation (`onTouchStart` / `onTouchEnd` with 40px swipe threshold).
  - Subtle Previous/Next arrow buttons, dot indicators, and a clickable thumbnail strip whenever `images.length > 1`.
  - Bidirectional variant sync: clicking a variant swatch with a linked `mediaId` jumps the carousel directly to that photo while keeping free swiping/thumbnail browsing available.

### 4. Smart FAQ Pre-Screening & Nonprofit Tax Exemption (`src/components/prototype/SupportIssueModal.jsx`, `src/components/prototype/supportFaqTopics.js`, `src/pages/FaqPage.jsx`)
- Added interactive topic pre-screening (`Order status / tracking`, `International shipping`, `Returns & final sale`, `Custom text typo / edit`, `Nonprofit (501(c)(3)) tax exemption`) plus live keyword matching in `SupportIssueModal`.
- Selecting a topic immediately displays the **instant FAQ answer + self-service CTA** (linking to `/order/lookup`, Etsy international shop, `/policies/returns`, or `/faq`) *before* revealing the **"Send message to Trisha"** form, with a clear **`"Did this help?"` → `"Yes, all set"` / `"I still need help → Contact us"`** toggle.
- Added the **Nonprofit (501(c)(3)) Tax Exemption** FAQ entry on `/faq` explaining Texas Form 01-339 for TX nonprofits and noting that out-of-state nonprofits already pay `$0` sales tax at checkout.

### 5. Connected Order Status Timeline (`src/pages/OrderLookupPrototype.jsx`, `functions/ecommerce/lookupOrder.js`)
- Replaced the 4 separate status cards with a single connected progress stepper (`Order Placed` → `In Production` → `Shipped` → `Delivered`) that renders horizontally on `sm+` viewports and vertically on mobile.
- Displays completed checkmarks (`#1B4332`), active terracotta step ring (`#B8725C`), and step timestamps (surfacing sanitized `createdAt`, `paidAt`, `fulfillmentEvents`, and shipment timestamps from `lookupOrder`).

### 6. All-Numeric 10-Digit Order IDs (`shared/utils/orderNumber.js`, `shared/schemas/order.js`, `functions/shared/`)
- Switched `generateOrderNumber()` to generate cryptographically random **10-digit all-numeric** order IDs (`YY` + 8 random digits via `crypto.randomInt(0, 100_000_000)`, e.g. `2648192045`).
- Exported `OrderNumberSchema` accepting **both** the new 10-digit numeric format and legacy Crockford Base32 `TR-YY-XXXXXX` codes (keeping existing test orders like `TR-26-TJX1X0` valid and searchable).
- Synced `shared/` into `functions/shared/` via `npm run sync:shared`.

### 7. Estimated Delivery Date Range (`shared/utils/deliveryEstimate.js`, `src/pages/OrderSuccess.jsx`, `functions/ecommerce/emailTemplates.js`)
- Added pure business-day helper `computeEstimatedDeliveryRange({ items, shippingTier, orderDate })` and `addBusinessDays(startDate, businessDays)` (skipping weekends).
- Computes processing (`1–2` business days for `IN_STOCK`, `2–4` for `MADE_TO_ORDER`, taking the max across all items in the order) + carrier transit (`3–5` business days Standard, `2–3` Expedited).
- Displays **`"Estimated Delivery: <Month Day> – <Month Day>"`** on `/order/success` and inside the Buyer Order Confirmation email (`buildBuyerOrderConfirmationEmail`).

### 8. Bidirectional B2C ↔ B2B Switching (`src/components/Navbar.jsx`, `src/components/retail/RetailNavbar.jsx`)
- Added a `"Shop Retail"` pill link (`/browse`) and a live Shopping Bag count badge (`/browse?bag=1`, visible whenever the bag has items and synced via `PROTOTYPE_UPDATED_EVENT` + `storage`) to both desktop and mobile views of the B2B `/business` `Navbar`, complementing the existing `"Custom Confetti & B2B"` link on `RetailNavbar`.

### 9. CDN-Cached Catalog Endpoint, Admin CORS Allowlist & `maxInstances` Caps (`functions/ecommerce/getCatalog.js`, `functions/index.js`, `firebase.json`, `src/services/catalogService.js`)
- Created pure `functions/ecommerce/getCatalog.js` querying active `products/`, validating against `ProductDocSchema`, sorting by `featuredRank` ascending / `sortScore` descending, and setting `Cache-Control: public, max-age=300, s-maxage=600`.
- Wired `fetchActiveCatalog()` in `src/services/catalogService.js` to fetch `/api/catalog` when `isLiveBackendEnabled()` is true, with graceful fallback to Firestore and the local seed catalog.
- Added `/api/catalog` → `getCatalog` rewrite in `firebase.json`.
- Added strict `ADMIN_CORS_ORIGINS` (`['https://admin.triyadesigns.com', /^https:\/\/triya-designs.*\.web\.app$/, /^http:\/\/localhost:\d+$/]`) to `adminUpdateFulfillment`, `adminIssueRefund`, and `adminAnonymizeCustomer` in `functions/index.js`.
- Added `maxInstances: 10` caps to all HTTP Cloud Functions in `functions/index.js`.
- Confirmed untouched: `firestore.rules`, `replicateQuoteToAdmin`, live B2B `quotes/` and `mail/` flows, and `src/utils/analytics.js` / telemetry files.

---

## Verification Results

| Check | Command | Result |
|---|---|---|
| Shared Sync | `npm run sync:shared` | **PASS** (`shared/` synced cleanly into `functions/shared/`) |
| Unit & Component Tests | `npm test` | **PASS — 87/87 tests across 19 files** (including new `deliveryEstimate.test.js` & `uxPolishAndCaching.test.jsx`) |
| Firestore Rules & Emulator Tests | `npm run test:rules` | **PASS — 26/26 tests across 6 files** against local Firestore Emulator (`demo-triya-designs`) |
| ESLint | `npm run lint` | **PASS — 0 errors** (5 pre-existing React hooks warnings in untouched `Hero.jsx` & `ProductBrowser.jsx`) |
| Production Build | `npm run build` | **PASS — 0 errors** (`vite build` succeeded cleanly) |
| Cloud Functions Syntax | `node -c functions/index.js` | **PASS** |

---

## UX Notes
- **Mobile Browse Ergonomics:** The 2-column square grid keeps 4 products visible above/near the fold on standard mobile viewports while preserving full-width title readability via vertical title/price stacking on `< sm`.
- **Zero-Confusion Digital Pricing:** Replacing `$0.00` with `"Digital on Etsy"` / `"See price on Etsy"` removes the false impression that printable PDFs are free while nudging buyers cleanly to Etsy.
- **Support Ticket Deflection:** Surfacing instant self-service answers for the top 5 buyer questions (tracking, international shipping, returns/final sale, custom typos, and 501(c)(3) tax exemption) reduces manual support volume while keeping a 1-click escape hatch (`"I still need help → Contact us"`) when Trisha's intervention is genuinely needed.
