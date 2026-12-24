# Implementation Report: B2B Quote-to-Pay Payment Link, Legal/Demo Polish & 4 Medium Audit Fixes

- **Branch:** `feat/b2b-payment-link-and-polish` (branched off `feat/ecommerce-checkout-m5-prep`)
- **Implementation Commit:** `03dd5bd`
- **Date:** 2026-12-23 / 2026-12-24
- **Guardrails Preserved:**
  - `functions/index.js` — **untouched**
  - `firestore.rules` — **untouched**
  - Live B2B `quotes/` and `mail/` flows — **untouched**

---

## 1. B2B Quote → Stripe Payment Link Prototype & Backend Handler

### Backend Handler (`functions/ecommerce/createB2BPaymentLink.js`)
- Implemented pure, dependency-injected `handleCreateB2BPaymentLink({ authToken, body, db, stripe, nowMs })`.
- **Admin Auth:** Enforces `assertVerifiedAdmin(authToken)` from `functions/ecommerce/adminAuth.js` (`401` if unauthenticated, `403` if missing verified `admin: true` claim).
- **Strict Zod Validation (`CreateB2BPaymentLinkRequestSchema`):** Validates `quoteId`, `customerName`, `customerEmail`, optional `companyName`, `lineItems` (1–50 items with positive integer `unitAmountCents` and `quantity`), non-negative integer `shippingCents`, `paymentSchedule` (`FULL` | `DEPOSIT_50`), `allowAchBankTransfer`, `taxExempt`, optional `taxExemptCertificateId`, and optional `notes`.
- **Integer-Cent Pricing & Deposit Math (`calculateB2BQuoteTotals`):** Computes `subtotalCents`, `shippingCents`, `fullTotalCents`, `amountDueCents` (using `Math.ceil(fullTotalCents / 2)` for `DEPOSIT_50` so `amountDueCents + balanceRemainingCents === fullTotalCents` on odd totals), and `balanceRemainingCents`.
- **Fee Estimator (`estimateB2BFeesCents`):** Computes Stripe Card (`2.9% + $0.30`) vs. ACH Direct Debit (`0.8%`, `$5.00` cap) fees and ACH savings in integer cents.
- **Stripe Payment Link Configuration:**
  - `payment_method_types`: `['card', 'us_bank_account']` when ACH is enabled, `['card']` otherwise.
  - `automatic_tax`: `{ enabled: !taxExempt }` (with `txcd_99999999` / `txcd_92010001` tax codes when taxable).
  - `DEPOSIT_50` emits a single exact deposit line item with full breakdown stored in metadata & Firestore; `FULL` emits each custom line item plus optional shipping line item.
  - Persists an audit record in a dedicated collection `b2b_payment_links/{id}` without mutating live `quotes/` documents.
- **Tests Added:**
  - Unit tests: `tests/unit/createB2BPaymentLink.test.js` (5 tests: fee estimator, odd-cent 50% deposit math, auth/Zod rejections, Card+ACH+50% deposit+tax-exempt, Card-only+100% upfront+taxable).
  - Firestore Emulator integration tests: `tests/rules/ecommerce.b2bPaymentLink.test.js` (2 tests: verifies `b2b_payment_links/` persistence while confirming seeded `quotes/` doc is untouched, and verifies unverified admin rejection before Stripe/Firestore calls).

### Admin Prototype Tab (`src/pages/AdminOrdersPrototype.jsx`, `src/components/prototype/B2BQuoteToPayTab.jsx`, `src/utils/prototypeStore.js`)
- Added a top-level workspace tab bar (**Order Fulfillment** | **B2B Quote-to-Pay**) in `src/pages/AdminOrdersPrototype.jsx`.
- Built `src/components/prototype/B2BQuoteToPayTab.jsx` allowing an admin to:
  - Select from 3 realistic B2B quotes (`QT-2026-104`, `QT-2026-109`, `QT-2026-112`).
  - Add, edit, and remove custom line items and custom shipping.
  - Toggle **50% Deposit** vs. **100% Upfront** (showing due today vs. remaining balance).
  - Toggle **Card + ACH Bank Transfer (0.8%, $5 cap)** with live Card vs. ACH fee savings calculation.
  - Toggle **B2B Tax-Exempt** (with optional resale/exemption certificate ID input).
  - Preview and copy a branded `https://triyadesigns.com/pay/...` Payment Link card.
  - Click **Simulate Paid Quote → Convert to Order** (`createSimulatedB2BOrder` in `src/utils/prototypeStore.js`) to immediately add the paid B2B order into the **To Pack** fulfillment queue and jump directly to it.

---

## 2. Trisha's Legal / Demo Polish

- **US-Only Direct Checkout Notice + Etsy Shop Link:**
  - `src/pages/BrowseHome.jsx`: Added *"Direct checkout currently ships to the US only — international shoppers can order via our Etsy shop"* with a link to `https://triyadesigns.etsy.com` in the storefront header, and inside the Product Detail modal (linking to the product's Etsy listing or `https://triyadesigns.etsy.com`).
  - `src/pages/FaqPage.jsx`: Updated the shipping FAQ answer with the friendly US-only notice and a clickable *"Visit our Etsy shop"* link (`https://triyadesigns.etsy.com`).
- **Order Confirmation Safe-Sender Tip:**
  - `functions/ecommerce/emailTemplates.js`: Added a 1-line transactional tip to `buildBuyerOrderConfirmationEmail`: *"Tip: Add `orders@triyadesigns.com` to your contacts/safe senders so shipping & tracking updates don't land in spam."*
  - `tests/unit/emailTemplates.test.js`: Added assertions verifying `orders@triyadesigns.com` and `safe senders` appear in the rendered confirmation email.

---

## 3. Remaining 4 Medium Audit Fixes

1. **`functions/ecommerce/getOrderSummary.js` (+ `src/pages/OrderSuccess.jsx`):**
   - Fails closed with HTTP `410 Gone` if `receiptAccessExpiresAt` is missing, invalid, or elapsed (previously only expired when `expiresMs > 0`).
   - Masks `shippingCity` and `shippingState` as `null` when `order.gift?.isGift` is true (or `order.gift` is present without `isGift: false`).
   - Updated `src/pages/OrderSuccess.jsx` to display *"Shipping to Gift recipient (hidden for privacy)"* when `isGift` is true or city/state are masked.
2. **`functions/ecommerce/ogMetaRenderer.js`:**
   - Resolves root-relative `og:image` paths (e.g., `/images/confetti-gold.jpg`) against the normalized origin (`https://triyadesigns.com`) while leaving absolute `https://...` URLs untouched.
3. **`OTHER` Carrier `trackingUrl` Reconciliation (`shared/schemas/order.js`, `functions/ecommerce/adminUpdateFulfillment.js`, `npm run sync:shared`):**
   - Updated `ShipmentSchema` in `shared/schemas/order.js` so `trackingUrl` is `.nullable()` with a `.refine()` requiring a non-null `https://` URL for all standard carriers (`USPS`, `UPS`, `FEDEX`, `DHL`) while permitting `null` for `ShippingCarrier.OTHER` (matching `buildTrackingUrl` in `shared/utils/sanitize.js`).
   - Updated `functions/ecommerce/adminUpdateFulfillment.js` to store `trackingUrl ?? null` instead of a synthetic fallback URL for `OTHER`.
   - Ran `npm run sync:shared` to sync `shared/schemas/order.js` → `functions/shared/schemas/order.js`.
4. **`scripts/migrate-sheet-to-firestore.mjs`:**
   - Added `toFirestoreProductDoc(product, TimestampClass)` and `runMigrationWrite(csvText, { db, Timestamp })` for opt-in `--write` mode with Firestore `Timestamp.fromDate(...)` conversion and an all-or-nothing invalid-row abort guard.
   - Kept `--dry-run` as the default CLI behavior (`--write` must be explicitly passed and `--dry-run` absent).
- **Tests Added:** `tests/unit/auditMediumFixes.test.js` (4 tests) and expanded `tests/unit/migrateSheet.test.js` (3 tests total).

---

## 4. Verification Results

| Check | Result |
|---|---|
| `npm run sync:shared` | Passed (`shared/` → `functions/shared/`) |
| `npm test` | **17/17 test files passed (74/74 tests)** |
| `npm run test:rules` | **6/6 test files passed (26/26 tests)** against local Firestore Emulator |
| `npm run lint` | **0 errors** (5 pre-existing warnings in `Hero.jsx` and `ProductBrowser.jsx`) |
| `npm run build` | **0 errors** (`vite build` succeeded in 2.49s) |

---

## 5. Files Changed / Added

**Created:**
- `functions/ecommerce/createB2BPaymentLink.js`
- `src/components/prototype/B2BQuoteToPayTab.jsx`
- `tests/unit/createB2BPaymentLink.test.js`
- `tests/unit/auditMediumFixes.test.js`
- `tests/rules/ecommerce.b2bPaymentLink.test.js`
- `docs/ecommerce/REPORT_B2B_PAYMENT_LINK_AND_POLISH.md`

**Modified:**
- `src/pages/AdminOrdersPrototype.jsx`
- `src/utils/prototypeStore.js`
- `src/pages/BrowseHome.jsx`
- `src/pages/FaqPage.jsx`
- `src/pages/OrderSuccess.jsx`
- `functions/ecommerce/emailTemplates.js`
- `functions/ecommerce/getOrderSummary.js`
- `functions/ecommerce/ogMetaRenderer.js`
- `functions/ecommerce/adminUpdateFulfillment.js`
- `shared/schemas/order.js`
- `functions/shared/schemas/order.js`
- `scripts/migrate-sheet-to-firestore.mjs`
- `tests/unit/emailTemplates.test.js`
- `tests/unit/migrateSheet.test.js`
- `docs/ecommerce/PROGRESS_LOG.md`
