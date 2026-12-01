# Milestone 1 Implementation Progress Log

**Branch:** `feat/ecommerce-checkout-m1`  
**Spec:** `docs/ecommerce/tdd_stripe_firestore.md` (Draft v2.1)  
**Handoff Contract:** `docs/ecommerce/AGENT_HANDOFF_M1.md`

---

## Status Summary
- [x] Task 1: Test Harness & Tooling Setup (Vitest, RTL, Rules Unit Testing, Playwright, Emulators)
- [x] Task 2: Shared Zod Schemas (`shared/schemas/`) & Pure Business Logic (`shared/utils/`) + 100% Unit Tests
- [x] Task 3: Hardened `firestore.rules` & `firestore.indexes.json` + Security Rules Tests (Emulator-Only)
- [x] Task 4: Seed Script (`scripts/seed-emulator-catalog.mjs`) & Firestore Catalog Service
- [x] Task 5: Playwright E2E CUJ Simulations + Visual Screenshots (`test-results/screenshots/`)
- [x] Task 6 (Stretch): `BrowserRouter` Migration with Legacy Hash Fallback

---

## Execution Log

### 2026-11-30 — Task 1: Test Harness & Tooling Setup
- **Status:** `DONE`
- **Commit SHA:** `3f68ea5` (`chore(test): configure vitest, rules-unit-testing, playwright, and firebase emulators`)
- **Files Created/Modified:**
  - Created: `vitest.config.js`, `vitest.rules.config.js`, `playwright.config.js`, `tests/setup.js`, `tests/unit/harness.test.js`
  - Modified: `package.json`, `package-lock.json`, `firebase.json` (emulators block + TDD §5.2 CSP/HSTS/X-Frame-Options/Referrer-Policy headers), `eslint.config.js` (added Node/test globals, ignored generated artifacts & legacy `functions/`), `src/components/retail/ProductBrowser.jsx`, `src/pages/DigitalHome.jsx`, `src/pages/RishtaHome.jsx` (removed pre-existing unused bindings so `npm run lint` exits 0)
- **Verification Results:**
  - `npm run lint`: 0 errors (5 pre-existing React hooks warnings in `Hero.jsx` and `ProductBrowser.jsx`)
  - `npm test`: `1/1 passed` (`tests/unit/harness.test.js`)
  - `npm run build`: `0 errors` (`vite build` succeeded in 3.59s)
  - `npx playwright install chromium`: completed cleanly

### 2026-11-30 — Task 2: Shared Zod Schemas & Pure Business Logic
- **Status:** `DONE`
- **Commit SHA:** `227b144` (`feat(schemas): add TDD v2.1 Zod schemas, domain utils, and 100% unit tests`)
- **Files Created:**
  - `shared/schemas/enums.js`, `shared/schemas/product.js`, `shared/schemas/order.js`
  - `shared/utils/money.js`, `shared/utils/orderNumber.js`, `shared/utils/sanitize.js`, `shared/utils/stateMachine.js`
  - `tests/unit/schemas.test.js`, `tests/unit/money.test.js`, `tests/unit/orderNumber.test.js`, `tests/unit/sanitize.test.js`, `tests/unit/stateMachine.test.js`
- **Verification Results:**
  - `npm run lint`: 0 errors (5 pre-existing warnings)
  - `npm test`: `36/36 passed` across 6 test files
  - `npx vitest run --coverage`: `100%` statements, `100%` functions, `100%` lines (`95.21%` branches) across all `shared/schemas/` and `shared/utils/`
  - `npm run build`: `0 errors` (`vite build` succeeded in 3.30s)

### 2026-11-30 — Task 3: Hardened `firestore.rules` & `firestore.indexes.json`
- **Status:** `DONE`
- **Commit SHA:** `c8cad63` (`feat(security): add TDD v2.1 firestore.rules, indexes, and rules unit tests`)
- **Files Created/Modified:**
  - Created: `firestore.indexes.json` (all 6 TDD §2.6 indexes: 4 composite + 2 single-field overrides), `tests/rules/firestore.rules.test.js`
  - Modified: `firestore.rules` (TDD §5.1 rules with `isAdmin()` claim + verified email guard; preserved live B2B `quotes/` create rule untouched), `firebase.json` (wired `firestore.indexes.json`)
- **Verification Results:**
  - `npm run test:rules`: `8/8 passed` against local Firestore Emulator (`demo-triya-designs`)
  - `npm run lint`: 0 errors (5 pre-existing warnings)
  - `npm test`: `36/36 passed`
  - `npm run build`: `0 errors` (`vite build` succeeded in 3.27s)

### 2026-11-30 — Task 4: Seed Script & Storefront Catalog Integration
- **Status:** `DONE`
- **Commit SHA:** `35b791d` (`feat(catalog): add v2.1 emulator seed script and Firestore catalog service`)
- **Files Created/Modified:**
  - Created: `shared/data/seedCatalog.js` (8 Zod-validated Triya Designs SKUs covering directCheckout+externalListings, marketplace-only digital, hybrid physical+DIGITAL companion, multi-option variants with linked `mediaId` photos, `IN_STOCK` low-stock vs `MADE_TO_ORDER`, `unitQuantity`), `scripts/seed-emulator-catalog.mjs`, `scripts/set-admin-claim.mjs`, `src/services/catalogService.js`, `tests/unit/catalogService.test.js`
  - Modified: `src/firebase.js` (added `VITE_USE_EMULATORS=true` support for Firestore/Auth/Functions emulators without affecting prod), `src/pages/BrowseHome.jsx` (wired `catalogService` with graceful fallback + hybrid `DIGITAL` companion link), `package.json`, `package-lock.json` (`firebase-admin` devDependency)
- **Verification Results:**
  - `firebase emulators:exec --only firestore "node scripts/seed-emulator-catalog.mjs"`: `8/8` SKUs validated & seeded cleanly (`code 0`)
  - `npm run lint`: 0 errors (5 pre-existing warnings)
  - `npm test`: `41/41 passed` across 7 test files
  - `npm run build`: `0 errors` (`vite build` succeeded in 3.52s)

### 2026-11-30 — Task 5: Playwright E2E Simulation Suite + Visual Screenshots
- **Status:** `DONE`
- **Commit SHA:** `4acb433` (`test(e2e): add Playwright CUJ simulations with visual screenshot capture`)
- **Files Created/Modified:**
  - Created: `tests/e2e/storefront.spec.js` (6 CUJ end-to-end tests)
  - Modified: `src/pages/AdminOrdersPrototype.jsx` (added Printable Packing Slip modal with normal vs. gift mode hiding all prices), `src/pages/OrderLookupPrototype.jsx` (hardened shipping destination display to privacy-safe first name + City, State per TDD §4)
- **Visual Screenshots Captured & Verified (`test-results/screenshots/`):**
  - `test-results/screenshots/01-storefront.png` — Storefront browse, tag filters & hybrid `DIGITAL` companion link (`PASS`)
  - `test-results/screenshots/02-variant-modal.png` — Multi-option variant selection, live photo swap, price update & personalization note (`PASS`)
  - `test-results/screenshots/03-bag-free-shipping.png` — 1-click Add to Bag + free-shipping progress bar unlocked (`PASS`)
  - `test-results/screenshots/04-order-lookup.png` — Privacy-safe Order Lookup status view (`PASS`)
  - `test-results/screenshots/05-support-modal.png` — "Having issues?" support modal pre-filled with `Storefront` context (`PASS`)
  - `test-results/screenshots/06-packing-slip-gift.png` — Printable Packing Slip in Gift Mode with all prices hidden (`PASS`)
- **Verification Results:**
  - `npm run test:e2e`: `6/6 passed` (16.7s)
  - `npm run lint`: 0 errors (5 pre-existing warnings)
  - `npm test`: `41/41 passed` across 7 test files
  - `npm run build`: `0 errors` (`vite build` succeeded in 3.27s)

### 2026-11-30 — Task 6 (Stretch): `BrowserRouter` Migration with Legacy Hash Fallback
- **Status:** `DONE`
- **Commit SHA:** `d8d388d` (`feat(router): migrate HashRouter to BrowserRouter with legacy hash fallback`)
- **Files Created/Modified:**
  - Created: `src/utils/legacyHash.js`, `src/components/LegacyHashRedirect.jsx`, `tests/unit/legacyHashRedirect.test.jsx`
  - Modified: `src/App.jsx` (migrated `HashRouter` → `BrowserRouter`, mounted `<LegacyHashRedirect />` handling `#/business`, `#/rishta`, `#/browse`, etc. on mount and `hashchange` while leaving normal `#anchor` links untouched and blocking `#//` open redirects)
- **Verification Results:**
  - `npm run lint`: 0 errors (5 pre-existing warnings)
  - `npm test`: `44/44 passed` across 8 test files
  - `npm run test:e2e`: `6/6 passed` (18.1s — live Chromium verification of `/#/browse` redirecting seamlessly to `/browse`)
  - `npm run build`: `0 errors` (`vite build` succeeded in 3.37s)

### 2026-11-30 — Milestone 2 (Branch `feat/ecommerce-checkout-m2`): Checkout, Webhook, Receipt & OG Renderer
- **Status:** `DONE` (Emulator + Unit + E2E Verified; `functions/index.js` untouched until prod wiring)
- **Commit SHAs:**
  - `207b368` — `feat(checkout): add createCheckoutSession, stripeWebhook, getOrderSummary, and ogMetaRenderer with emulator tests`
  - `2d8ee17` — `feat(checkout): add /order/success receipt page with polling, localStorage scrub, and E2E test`
- **Files Created/Modified:**
  - Created: `functions/ecommerce/createCheckoutSession.js`, `functions/ecommerce/stripeWebhook.js`, `functions/ecommerce/getOrderSummary.js`, `functions/ecommerce/ogMetaRenderer.js`, `tests/rules/ecommerce.m2.test.js`, `src/pages/OrderSuccess.jsx`, `tests/unit/orderSuccess.test.jsx`
  - Modified: `eslint.config.js` (enabled linting on `functions/ecommerce/**/*.js` while keeping legacy `functions/index.js` ignored), `src/App.jsx` (added `/order/success`), `tests/e2e/storefront.spec.js` (added CUJ 7)
- **Visual Screenshot Captured:**
  - `test-results/screenshots/07-order-success.png` — Sanitized `/order/success` receipt view (`PASS`)
- **Verification Results:**
  - `npm run test:rules`: `15/15 passed` (`firestore.rules.test.js`: 8/8 + `ecommerce.m2.test.js`: 7/7 against local Firestore Emulator)
  - `npm run lint`: 0 errors (5 pre-existing warnings)
  - `npm test`: `46/46 passed` across 9 test files
  - `npm run test:e2e`: `7/7 passed` (18.4s)
  - `npm run build`: `0 errors` (`vite build` succeeded in 3.41s)

### 2026-11-30 — Milestone 3 (Branch `feat/ecommerce-checkout-m3`): Transactional Emails, Lookup/Support Handlers, FAQ/Legal Pages & GPC Analytics
- **Status:** `DONE` (Emulator + Unit + E2E Verified; `functions/index.js` untouched until prod wiring)
- **Commit SHAs:**
  - `59ba17f` — `feat(comms): add Resend email templates, lookupOrder, submitSupportIssue, and rate limiter with emulator tests`
  - `d2654f4` — `feat(legal): add FAQ, ToS, Returns, and Privacy pages plus GPC-compliant analytics`
- **Files Created/Modified:**
  - Created: `functions/ecommerce/rateLimit.js`, `functions/ecommerce/emailTemplates.js` (all 5 strictly transactional, HTML-escaped templates with deterministic `Idempotency-Key` headers), `functions/ecommerce/lookupOrder.js`, `functions/ecommerce/submitSupportIssue.js` (3/IP/hr rate limit, PII scrubber, Firestore-first persistence, 20/day Resend email circuit breaker + single daily digest warning), `tests/unit/emailTemplates.test.js`, `tests/rules/ecommerce.m3.test.js`, `src/pages/FaqPage.jsx`, `src/pages/LegalPolicies.jsx` (drafts flagged for owner/legal review), `tests/unit/analytics.test.js`
  - Modified: `src/utils/analytics.js` (GPC opt-out check, `session_id` stripping, one-way hashed `transaction_id`), `src/App.jsx` (added `/faq`, `/policies/terms`, `/policies/returns`, `/policies/privacy`), `src/pages/BrowseHome.jsx` (linked FAQ & policies in storefront help bar), `tests/e2e/storefront.spec.js` (added CUJ 8)
- **Visual Screenshot Captured:**
  - `test-results/screenshots/08-faq-and-policies.png` — FAQ & Draft Legal Policy pages (`PASS`)
- **Verification Results:**
  - `npm run test:rules`: `17/17 passed` (`firestore.rules.test.js`: 8/8 + `ecommerce.m2.test.js`: 7/7 + `ecommerce.m3.test.js`: 2/2 against local Firestore Emulator)
  - `npm run lint`: 0 errors (5 pre-existing warnings)
  - `npm test`: `50/50 passed` across 11 test files
  - `npm run test:e2e`: `8/8 passed` (21.0s)
  - `npm run build`: `0 errors` (`vite build` succeeded in 3.56s)

### 2026-11-30 — Milestone 4 (Branch `feat/ecommerce-checkout-m4`): Admin Fulfillment, Refunds, DSAR, Overdue Cron, `onOrderCreated` & CSV Export
- **Status:** `DONE` (Emulator + Unit Verified; `functions/index.js` untouched until prod wiring)
- **Commit SHA:** `27ac249` (`feat(admin): add M4 fulfillment, refund, DSAR, overdue cron, onOrderCreated, and accounting CSV exporter with emulator tests`)
- **Files Created:**
  - `functions/ecommerce/adminAuth.js`, `functions/ecommerce/onOrderCreated.js` (idempotent CRM upsert via `countedOrderIds`, zero gift recipient address stored, 2 Resend emails, FCM push), `functions/ecommerce/adminUpdateFulfillment.js` (dispute 409 lock, server `trackingUrl`, 1-click FTC Delay Notice), `functions/ecommerce/adminIssueRefund.js` (transactional balance check, UUID lock, optional pre-ship restock), `functions/ecommerce/adminAnonymizeCustomer.js` (DSAR PII scrubber retaining financial/tax totals), `functions/ecommerce/checkOverdueOrders.js` (daily FTC 16 CFR 435 24h scan)
  - `shared/utils/exportCsv.js` (formula-safe, street-address-free accounting CSV with Stripe fee net)
  - `tests/unit/exportCsv.test.js`, `tests/rules/ecommerce.m4.test.js`
- **Verification Results:**
  - `npm run test:rules`: `22/22 passed` (`firestore.rules.test.js`: 8/8 + `ecommerce.m2.test.js`: 7/7 + `ecommerce.m3.test.js`: 2/2 + `ecommerce.m4.test.js`: 5/5 against local Firestore Emulator)
  - `npm run lint`: 0 errors (5 pre-existing warnings)
  - `npm test`: `51/51 passed` across 12 test files
  - `npm run build`: `0 errors` (`vite build` succeeded in 3.61s)

### 2026-11-30 — Milestone 5 Prep (Branch `feat/ecommerce-checkout-m5-prep`): Dry-Run Sheet Migration & `submitB2BQuote`
- **Status:** `DONE` (Dry-Run + Emulator + Unit Verified; live B2B `quotes/` and `functions/index.js` untouched)
- **Commit SHA:** `0414422` (`feat(m5-prep): add dry-run Sheet migration script and submitB2BQuote handler with emulator tests`)
- **Files Created:**
  - `scripts/migrate-sheet-to-firestore.mjs` (dry-run default, strict `ProductDocSchema` validation, MoCRA topical-oil warning flag)
  - `functions/ecommerce/submitB2BQuote.js` (rate-limited, Zod-validated, strict `triya-designs` Firebase Storage URL host verification + FCM alert)
  - `tests/unit/migrateSheet.test.js`, `tests/rules/ecommerce.m5.test.js`
- **Verification Results:**
  - `npm run test:rules`: `24/24 passed` across 5 Firestore Emulator test suites
  - `npm run lint`: 0 errors (5 pre-existing warnings)
  - `npm test`: `52/52 passed` across 13 test files
  - `npm run build`: `0 errors` (`vite build` succeeded in 3.52s)

---

## Open Questions & Decisions for Human Review

1. **Pre-Deploy Warning — `mail/` rule vs. live B2B `src/components/Contact.jsx:278`:**
   - Per `AGENT_HANDOFF_M1.md` Task 3 & TDD §5.1, `firestore.rules` now sets `match /mail/{id} { allow read, write: if false; }` while keeping `match /quotes/{document} { allow create: if true; ... }` open until Milestone 5B.
   - However, `src/components/Contact.jsx:278` currently still calls `addDoc(collection(db, 'mail'), ...)` from the browser during B2B quote submissions.
   - **Action needed before running `firebase deploy --only firestore:rules`:** Either keep `mail/` `allow create: if true;` until Milestone 5B cutover (`submitB2BQuote`), or migrate B2B email queueing to a server trigger first so live B2B notifications are not interrupted.
2. **Shipping Policy Alignment (Prototype vs. TDD v2.1):**
   - `shared/utils/money.js` and `functions/ecommerce/createCheckoutSession.js` follow TDD v2.1 / Task 2 defaults (**$4.99** flat shipping, free at **≥ $35.00**).
   - Existing prototype store (`src/utils/prototypeStore.js`) still uses **$5.99** / **$50.00**. Confirm whether to unify the prototype storefront copy to `$4.99 / $35.00` before Trisha's demo.
3. **Draft Legal Policy Pages (`/policies/terms`, `/policies/returns`, `/policies/privacy`):**
   - All 3 pages currently display a `"Draft for Owner Review"` banner; Trisha + CPA/legal advisor should review sales tax permit status, topical oils MoCRA/insurance decision, and final-sale copy before live Stripe mode.
4. **Cloud Functions v2 Entrypoint Wiring (`functions/index.js`):**
   - All 11 ecommerce handlers in `functions/ecommerce/` are pure, dependency-injected, and emulator-tested, while `functions/index.js` remains 100% untouched. When ready to deploy to staging/test mode, add thin Firebase Functions v2 `onRequest`/`onDocumentCreated`/`onSchedule` wrappers with `defineSecret()` (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `CRM_HMAC_PEPPER`) and App Check.
