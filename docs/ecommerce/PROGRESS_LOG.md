# Triya Designs E-Commerce Implementation Progress Log

**Active Branch:** `feat/ecommerce-checkout-m5-prep` (Head: `1f5e834`)  
**Spec:** `docs/ecommerce/tdd_stripe_firestore.md` (Draft v2.1)  
**Legal Plan (Google Doc):** https://docs.google.com/document/d/1jqcUdac3rrF8LQThjwzwpnkCSzS0p-xZtW6y4KPCARs/edit  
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

### 2026-12-02 — Security Audit Fixes, Storefront UI Polish & Cloud Functions v2 Wiring
- **Status:** `DONE` (Unit + Lint + Build + Functions CJS/ESM load verified; `test:rules` & `test:e2e` pending re-run)
- **Commit SHA:** `1f5e834`
- **Key Changes:**
  - **Audit Critical/High Fixes:** Added `scripts/sync-functions-shared.mjs` + `functions/shared/` for deployable packaging; fixed `Timestamp` stripping in `stripeWebhook.js` & `adminIssueRefund.js`; added `pendingRefundCents` reservation + rollback on refund failure; fixed `charge.refunded` CRM spend decrement & Buyer Refund email; fixed `charge.dispute.created` undefined note & out-of-order `fulfillmentEvents`; normalized FCM token shapes; persisted `checkout_intents` before Stripe call + added `isAllowedCheckoutOrigin` allowlist; fixed split-shipment `SHIPPED -> SHIPPED` & `SEND_DELAY_NOTICE` guard; fixed DSAR coverage & GPC check before GA4 init.
  - **Cloud Functions v2 & Hosting Wiring:** Installed `stripe` & `zod` in `functions/`; created `functions/ecommerce/resendClient.js`; wired all 11 Cloud Functions v2 entrypoints in `functions/index.js` alongside untouched `replicateQuoteToAdmin` using `defineSecret()`; added `/api/*` Hosting rewrites in `firebase.json`.
  - **Storefront & Footer Polish:** Compact 4-col grid in `BrowseHome.jsx`, delicate sans-serif 2-line clamped titles, `"Prefer to DIY?"` moved into product modal, warm terracotta pills replacing yellow/amber, unified `$4.99 / $35+` shipping; cleaned `RetailFooter.jsx` (removed Lorem Ipsum, dead social links, fake form, unlaunched subbrands); wired real `/order/success` navigation and Preview Channel gating.
  - **Demo Strategy Decision:** Deferred simulated demo; next demo for Trisha will be a **real Stripe Test Mode + Resend email** demo on a 14-day Firebase Hosting Preview Channel.
- **Verification Results:**
  - `npm test`: `63/63 passed` across 15 test files
  - `npm run lint`: 0 errors (5 pre-existing warnings)
  - `npm run build`: `0 errors` (`1.25s`)
  - `require('./functions/index.js')`: all 12 exports loaded cleanly

### 2026-12-09 — Stakeholder Milestone: Stripe Access Granted & Trisha's Legal Feedback
- **Status:** `RECORDED` (Unblocks Test Mode Demo Setup; Legal Decisions Tracked Below)
- **Account & Infrastructure Updates:**
  - **Stripe:** Trisha created/configured Stripe access and added the technical owner to the Stripe account. Next: pull `sk_test_...`, configure Firebase Secrets, deploy Cloud Functions, wire Test Mode webhook (`whsec_...`), and verify business/tax origin address is set to **Texas (TX)** (not Georgia).
  - **Domain / DNS (`triyadesigns.com`):** Confirmed Trisha manages the domain registrar. Technical owner will create the free Resend account and coordinate with Trisha to add SPF/DKIM/DMARC DNS records so emails send from `orders@triyadesigns.com`.
- **Trisha's Responses to Legal & Compliance Plan (`legal_considerations_and_plan.md`) & Guidance:**
  1. **Texas Sales Tax Permit:** Trisha confirmed she **has an active Texas sales tax permit**. Action: enter TX permit in Stripe Tax and ensure Stripe business + Tax origin address is TX (origin-based intrastate sourcing).
  2. **Shipping Model vs. Taxability:** Currently configured as equal-to-Etsy item pricing + **$4.99 flat US shipping / free ≥ $35**. In TX, shipping on taxable goods is taxable whether stated separately or baked into price, and Stripe Tax (`txcd_92010001`) handles shipping taxability automatically. Purely a pricing/merchandising choice; keeping `$4.99 / Free ≥ $35` unless Trisha requests otherwise.
  3. **Essential Oils / Topical Products & Insurance:** Trisha confirmed she wants essentials positioned as cosmetics and **does not yet have product liability insurance**; asked whether *"pain relief"* or *"stress relief"* claims are allowed.
     - **Guidance:** **"Pain relief" is NOT allowed** for cosmetics (triggers FDA unapproved-drug classification). **"Stress relief"** is a high-risk gray area and should be replaced with sensory/aromatherapy phrasing (*"calming lavender scent," "refreshing aroma," "soothing scent for unwinding"*).
     - **Launch Decision:** Recommend **holding topical/essential oil SKUs out of Phase 1 direct checkout** (link to Etsy only) until product liability insurance is in place and all labels/copy are audited for FDA cosmetic compliance & MoCRA small-business exemption.
  4. **Storefront Policies & Clickwrap Consent:** Confirmed already built in draft form (`/policies/terms`, `/policies/returns`, `/policies/privacy`, `/faq`) with a `"Draft for Owner Review"` banner, plus Stripe Checkout `consent_collection.terms_of_service = 'required'` recording timestamp & policy version in Firestore. Action: Trisha reviews & approves final copy before removing draft banners for live launch.
  5. **International Visitors → Etsy Fallback:** Confirmed `externalListings[]` stays active alongside `directCheckout`. Action item added: include a friendly *"Direct checkout ships to US only — international shoppers can order via our Etsy shop"* note + link in the storefront/modal/FAQ.
  6. **Transactional Emails — Opt-Out & Safe Sender Note:** Purely transactional emails (order/shipping/delay/refund) are exempt from CAN-SPAM unsubscribe links provided they contain **zero promotional/marketing content** (future newsletters will require explicit opt-in, unsubscribe link, and physical/PO Box mailing address). Action item added: add a 1-line *"Add `orders@triyadesigns.com` to your contacts/safe senders so shipping updates don't go to spam"* tip to the Order Confirmation email template, paired with SPF/DKIM/DMARC DNS verification.
  7. **Stripe State Setup (GA vs. TX):** Trisha noted her Stripe may currently be set to **Georgia (GA)**. **Action required before Live Mode / Stripe Tax:** Update Stripe Business Details and Stripe Tax Origin Address to **Texas (TX)** so TX origin-based sales tax and 1099-K reporting match her TX registration.

### 2026-12-21 — Legal Q&A Tab Published & Follow-Up Decisions Confirmed
- **Status:** `RECORDED` (Waiting on Resent Stripe Developer Invite)
- **Google Doc Update:** Created new tab **"Trisha Q&A (Dec 2026)"** (`tab=t.cv5pns16pk6n`) on the Legal, Tax & Compliance Google Doc (`1jqcUdac3rrF8LQThjwzwpnkCSzS0p-xZtW6y4KPCARs`) so Trisha can review all questions and answers directly.
- **Stripe Invite & Address Update:** Initial Dec 9 Stripe team invite hit Stripe's 7-day expiry; Trisha is resending the Developer invite. Trisha confirmed she **updated her Stripe business address to Texas (TX)** (Tax Origin Address will appear once Stripe Tax is activated).
- **Confirmed Decisions from Trisha's Follow-Ups:**
  - **Shipping Model Confirmed:** Keeping **$4.99 flat US shipping + Free ≥ $35** to protect margins on ground-shipped items. Recommended **Pirate Ship** ($0/mo) post-launch for USPS Ground Advantage / UPS commercial rates matching Etsy Labels.
  - **Out-of-State Nexus Clarified:** Confirmed *Wayfair* economic nexus rules (no back-taxes on orders before crossing a threshold; Stripe Tax alerts early under **Tax → Thresholds**; register & toggle state ON going forward if a non-TX state approaches threshold, checking CPA on whether Etsy marketplace orders count toward that state's threshold).

### 2026-12-25 — Initial In-Person Demo with Trisha (Feedback Round 1 & Backlog)
- **Status:** `RECORDED` (Demo succeeded end-to-end on frozen Preview Channel `trisha-demo`; 10 feedback items captured)
- **Demo Feedback & Planned Actions:**
  1. **Mobile 2-Column Browse Grid:** Current 1-column mobile layout makes browsing slow; update `BrowseHome.jsx` to a compact 2-column mobile grid (`grid-cols-2`) with clean spacing and tap targets.
  2. **AI / Gemini Product Photo Standardization:** Explore batch-editing existing product photos with Gemini/Nano Banana using a locked brand style prompt (warm `#FDFBF9` background, consistent lighting/framing) so the catalog looks visually cohesive.
  3. **Bug — Digital Download Shows `$0.00` (`TR-DIGI-DESI`):** `catalogService.js` defaults `minPriceCents` to `0` when `directCheckout` is absent, and `BrowseHome.jsx` renders `$0.00`. Fix: hide `$0.00` on marketplace-only SKUs and show `"View on Etsy"` / `"Digital on Etsy"` (or optional display price).
  4. **Etsy Share & Save Links (Source of Truth):** Current 8 seed SKUs use regular `triyadesigns.etsy.com/listing/...` links instead of Trisha's **Etsy Share & Save** links (saves 4% Etsy fees). Schema (`externalListings[].url`) already supports Share & Save URLs — must populate exclusively from Trisha's Google Sheet / Etsy source of truth.
  5. **Comprehensive First-Party Logging & Telemetry:** Currently only GA4 (`src/utils/analytics.js`) + basic `console.*` logs exist. Add structured `firebase-functions/logger` backend telemetry + first-party funnel/error telemetry (checkout funnel, Etsy clickouts, FAQ deflection rate, client error reporting, and Cloud Monitoring alerts).
  6. **Follow-Up Milestone — Native Blog Migration:** Track migrating Trisha's external blog onto `triyadesigns.com/blog` so SEO traffic stays on-domain.
  7. **Smart FAQ Pre-Screening in Support Flow:** Before showing the "Send to Trisha" form in `SupportIssueModal.jsx`, detect the selected topic/keywords and surface the matching FAQ answer + instant self-service link (e.g., `/order/lookup`, Etsy international link, return policy), with a *"Still need help? Contact us"* button — plus telemetry for FAQ deflection.
  8. **Multi-Image Product Gallery + Mobile Swipe:** Schema (`media[]`) already supports unlimited images per SKU independent of variants; upgrade `BrowseHome.jsx` product modal with a touch-swipeable carousel, dot indicators, prev/next arrows, and thumbnail strip (still syncing to `variant.mediaId` on swatch click).
  9. **Source-of-Truth Catalog Data (Trash & Recycling Decals):** Confirmed the 8 demo SKUs in `seedCatalog.js` had hand-authored placeholder variant colors (e.g., `TR-DECL-TRASH`). Rule locked: **zero invented product data** — wipe sample SKUs and import exclusively from Trisha's real source-of-truth Sheet/Etsy export before catalog review/launch.
  10. **Stripe Mobile Address Field Expansion:** Confirmed this is Stripe Hosted Checkout's built-in mobile Address Autocomplete UX (shows single autocomplete bar first, expands Street/City/State/ZIP when typing or tapping "Enter address manually"); not configurable in Stripe Hosted Checkout.
- **Demo Feedback Round 2 (Same Session — Additional Requirements & Roadmap):**
  11. **Full Inventory & Catalog Management in `triya-admin`:** Long-term plan confirmed — migrate completely off the Google Sheet after initial import and manage all products, variants, photos, stock counts, and Share & Save links natively in `triya-admin`.
  12. **Stripe Automatic Invoices (Retail vs. Corporate/B2B):** Stripe Checkout sends payment receipts by default (not formal PDF invoices, which cost 0.4% up to $2 on Stripe Starter). Plan: keep $0 Resend Order Confirmation + Stripe payment receipt for retail; enable `invoice_creation: { enabled: true }` (or Stripe Invoicing) for B2B/corporate orders.
  13. **Nonprofit Tax Exemption (501(c)(3)):** Supported legally via TX Exemption Certificate (Form 01-339) kept on file 4+ years. Handled via B2B `taxExempt: true` Payment Link pre-order, or partial tax refund post-order via `adminIssueRefund` — add FAQ entry explaining the process.
  14. **First-Party Telemetry & Funnel Architecture:** Handing off to remote agent (`feat/first-party-telemetry`) using client-side event batching (`sendBeacon`), structured `firebase-functions/logger` logs, daily pre-aggregated Firestore rollup counters (`telemetry_daily/YYYY-MM-DD` via `FieldValue.increment(1)` for minimal reads), and compact TTL session journeys (`telemetry_sessions/{sessionId}`).
  15. **Estimated Delivery Dates on `/order/success`:** Compute business-day processing + carrier transit window and show estimated delivery date range on `/order/success` and Order Confirmation email.
  16. **All-Numeric Order IDs:** Switch `shared/utils/orderNumber.js` from alphanumeric Crockford Base32 (`TR-26-XXXXXX`) to all-numeric (e.g., 10-digit `26XXXXXXXX`, `YY` + 8 random digits).
  17. **Expedited Shipping Upgrades in Cart / Checkout:** Add selectable shipping tiers (Standard $4.99 / Free ≥ $35 + Expedited Priority tier — Trisha to confirm exact price) via Stripe Checkout `shipping_options[]`.
  18. **Future Feature — Cart Item Recommendations:** Suggest complementary items inside the Bag drawer (especially paired with the Free Shipping progress bar) to lift average order value.
  19. **Order Status Timeline UI (`/order/lookup`):** Replace the 4 separate status cards in `OrderLookupPrototype.jsx` with a single clean connected progress timeline/stepper.
- **Strategic Pivot & Launch Scope Locked (2026-12-25 Evening):**
  - **High-AOV B2B Custom Proof Link Promoted to Launch MVP:** Per Trisha's insight, corporate Custom Logo Confetti orders have much higher AOV (saving $30–$150/order vs. Etsy). Architecture: Trisha uploads approved proof in `triya-admin` → generates unguessable `/custom/:token` link showing the client's approved proof + pack-size selector + logo upsell add-ons (stickers/decals) + **Buy Now** AND **Add to Bag & Keep Browsing** (unified cart with regular retail items).
  - **Bidirectional B2C ↔ B2B Switching:** Seamless navigation between `/browse` and `/business` with shared Bag indicator.
  - **Bot Defense & Firestore Read Caching:** Plan locked — Firebase App Check, `maxInstances` caps + GCP billing budget alerts on all Cloud Functions, CDN-cached `GET /api/catalog` (`Cache-Control: s-maxage=600`) to cut catalog reads by ~99%, paginated admin queries (`limit(50)`), and pre-aggregated daily telemetry rollups.
  - **TX Nonprofit Tax Clarification:** Out-of-state nonprofits already pay $0 tax (TX-only nexus); TX Exemption Certificate (Form 01-339) is only needed for nonprofits shipping to a Texas address.
  - **Phase 1 Initial Catalog Focus:** Launch with Trisha's **top ~5 high-AOV / B2B-prioritized listings** (skipping lower-AOV items like Rakhis for Phase 1).
  - **Email Stack Decision (AWeber vs. Resend):** Stick with **Resend** (free tier) for all transactional order/shipping/refund emails; keep Trisha's free **AWeber** account strictly for optional post-launch marketing/newsletter signups.
  - **Google Doc Updated:** Added **"Trisha's Pre-Launch Checklist"** tab to the shared Legal/Launch Google Doc (`1jqcUdac3rrF8LQThjwzwpnkCSzS0p-xZtW6y4KPCARs`).

### 2026-12-23 — B2B Quote-to-Pay Payment Link, Legal/Demo Polish & 4 Medium Audit Fixes (Branch `feat/b2b-payment-link-and-polish`)
- **Status:** `DONE` (Unit + Firestore Emulator + Lint + Build Verified; `functions/index.js`, `firestore.rules`, and live B2B `quotes/`/`mail/` untouched)
- **Report:** `docs/ecommerce/REPORT_B2B_PAYMENT_LINK_AND_POLISH.md`
- **Commit SHA:** `03dd5bd` (`feat(ecommerce): add B2B quote-to-pay link handler & tab, legal/demo polish, and 4 medium audit fixes`)
- **Key Changes:**
  - **B2B Quote-to-Pay:** Added pure, Zod-validated, `adminAuth`-gated `functions/ecommerce/createB2BPaymentLink.js` (50% deposit vs. 100% upfront, Card + ACH 0.8%/\$5 cap toggle, B2B Tax-Exempt toggle, `b2b_payment_links/` persistence) with unit + emulator tests, plus an interactive **B2B Quote-to-Pay** tab in `src/pages/AdminOrdersPrototype.jsx` (`B2BQuoteToPayTab.jsx`) that simulates paid conversion into the `To Pack` queue.
  - **Legal/Demo Polish:** Added US-only direct checkout + Etsy link notice to `BrowseHome.jsx` (header + product modal) and `FaqPage.jsx`; added `orders@triyadesigns.com` safe-sender tip to Order Confirmation in `functions/ecommerce/emailTemplates.js`.
  - **4 Medium Audit Fixes:** `getOrderSummary.js` (fail-closed missing `receiptAccessExpiresAt` + gift city/state masking), `ogMetaRenderer.js` (root-relative `og:image` → absolute URL), `OTHER` carrier nullable `trackingUrl` reconciled between `shared/utils/sanitize.js` & `shared/schemas/order.js` (+ `npm run sync:shared`), and `scripts/migrate-sheet-to-firestore.mjs` opt-in `--write` mode with Firestore `Timestamp` conversion.
- **Verification Results:**
  - `npm test`: `74/74 passed` across 17 test files
  - `npm run test:rules`: `26/26 passed` across 6 Firestore Emulator test files
  - `npm run lint`: 0 errors (5 pre-existing warnings)
  - `npm run build`: 0 errors (`2.49s`)

---

## Open Questions & Action Items for Launch

1. **Pre-Deploy Warning — `mail/` rule vs. live B2B `src/components/Contact.jsx:278`:**
   - Do **NOT** deploy `firestore.rules` locking `mail/{id}` until Milestone 5B (`submitB2BQuote`) cutover; keep `mail/` and `quotes/` open for live B2B notifications.
2. **Stripe State & Tax Configuration (Trisha / Owner):**
   - Business address updated to **Austin, TX** (2026-12-21/22); Test Mode TX registration configured without permit ID for demo.
   - **LIVE LAUNCH GATE:** Before switching to Live Mode, Trisha must enter her actual **11-digit Texas Sales Tax Permit / Taxpayer Number** under **Live Mode → Tax → Registrations → Texas** and confirm **Origin Address = Austin, TX**.
3. **Essential Oils / Topical SKUs Gate (Trisha):**
   - Keep topical/essential oil SKUs Etsy-only in Phase 1 until product liability insurance is acquired and product copy/labels are audited to remove drug claims (*"pain relief"*, *"stress relief"*).
4. **Draft Legal Policy Review & Stripe Public URLs (Trisha / Owner — LIVE LAUNCH GATE):**
   - Review the **"Draft Storefront Policies (Review)"** tab in the Legal Google Doc (Terms of Service, Shipping & Return Policy, Privacy Policy) and approve final wording (return window, return shipping responsibility, legal entity name).
   - Replace draft copy in `src/pages/LegalPolicies.jsx` and remove the `"Draft for Owner Review"` banner.
   - **LIVE LAUNCH GATE:** Update Stripe Dashboard **Settings → Business settings → Public details** to point **Terms of service URL** to `https://triyadesigns.com/policies/terms`, **Privacy policy URL** to `https://triyadesigns.com/policies/privacy`, and **Customer support URL** to `https://triyadesigns.com/faq` (replacing any temporary Preview Channel URLs).
5. **Pre-Launch Small Polish Items (Engineering):**
   - ~~Add *"Add `orders@triyadesigns.com` to your safe senders"* note to `functions/ecommerce/emailTemplates.js` (Order Confirmation).~~ *(Done in `feat/b2b-payment-link-and-polish`)*
   - ~~Add *"US-only direct checkout — international visitors can order via our Etsy shop"* note + link in storefront/modal/FAQ.~~ *(Done in `feat/b2b-payment-link-and-polish`)*
   - ~~Complete remaining 4 medium audit items (`getOrderSummary` expiry/gift masking, `ogMetaRenderer` absolute `og:image`, `OTHER` carrier tracking URL, `migrate-sheet-to-firestore.mjs --write`).~~ *(Done in `feat/b2b-payment-link-and-polish`)*
   - Coordinate with Trisha to add Resend SPF/DKIM/DMARC DNS records on `triyadesigns.com`.
   - Build B2B Custom Proof Link (`/custom/:token` + `createCustomProof` + unified cart + fixed Stripe `paymentLinks`/Checkout + ACH `async_payment_*` webhook + TX Form 01-339 validation + DSAR scrubbing).
   - **Firestore Delta-Sync Caching in `triya-admin`:** Enable IndexedDB persistent local cache + `where('updatedAt', '>', lastSyncedAt)` delta queries so reopening `triya-admin` only reads documents modified since the last read.
   - **First-Party Telemetry (1-Write-Per-Session Pattern):** Hold `feat/first-party-telemetry` until user shares their proven 1-write-per-session pattern from prior projects (eliminating hot-doc contention, read/write amplification, and `PHONE_REGEX` 10-digit order ID collision).
6. **FULL PRE-LAUNCH 5-LENS AUDIT GATE (MANDATORY BEFORE LIVE LAUNCH):**
   - Run a full independent multi-lens code review (Engineering, Security, Firebase Quota/Cost, Privacy/PII/GPC, Legal/Tax/FTC/CAN-SPAM) across both `triya-website` and `triya-admin` + \$1 live smoke test before opening `triyadesigns.com` to public retail traffic.
