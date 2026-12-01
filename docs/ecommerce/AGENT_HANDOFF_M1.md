# Autonomous Cloud Agent Handoff — Milestone 1 (Triya Designs E-Checkout)

**Branch:** `feat/ecommerce-checkout-m1`  
**Authoritative Spec:** `docs/ecommerce/tdd_stripe_firestore.md` (Draft v2.1)  
**Companion Docs:** `docs/ecommerce/prd_ecommerce_checkout.md`, `docs/ecommerce/cuj_walkthroughs.md`, `docs/ecommerce/risk_register_and_mitigations.md`, `docs/ecommerce/legal_considerations_and_plan.md`  
**Mandatory Progress Log:** `docs/ecommerce/PROGRESS_LOG.md`

---

## 1. Mission & Scope

You are implementing **Milestone 1** (and optional emulator-only stretch items if M1 is 100% green) on branch `feat/ecommerce-checkout-m1`. Your goal is to leave the repository in a **clean, demo-ready, 100%-tested foundation** that the team can review, run locally with Firebase Emulators, and inspect via Playwright screenshots.

### Hard Red Lines (DO NOT VIOLATE)
1. **NEVER run `firebase deploy`** (no Hosting, Functions, Rules, or Indexes pushes to production).
2. **NEVER modify live B2B `quotes/` rules or `functions/index.js` B2B replication** (`replicateQuoteToAdmin`). Legacy `triya-admin` and B2B quotes must remain 100% untouched until Milestone 5B.
3. **NEVER commit secrets** (`.env`, `service-account.json`, API keys, Stripe keys). Verify `git diff --cached` before every commit.
4. **NEVER invent or silently drift from TDD v2.1 schemas.** If any requirement is ambiguous, log it under **Open Questions** in `docs/ecommerce/PROGRESS_LOG.md` and choose the safest, most conservative option.
5. **NEVER skip tests or leave broken builds.** Every commit must pass `npm run lint`, `npm test`, and `npm run build` with 0 errors.

---

## 2. Ordered Task Checklist (Execute Strictly In Order)

### Task 1: Test Harness & Tooling Setup
- Install and configure **Vitest**, **@testing-library/react**, **@testing-library/user-event**, **jsdom**, **@firebase/rules-unit-testing**, **zod**, and **Playwright** (`@playwright/test`).
- Add scripts to `package.json`:
  - `npm test` (Vitest unit + component tests)
  - `npm run test:rules` (Firestore Security Rules tests against Firestore Emulator)
  - `npm run test:e2e` (Playwright E2E tests saving screenshots to `test-results/screenshots/`)
- Configure `firebase.json` with an `"emulators"` block (`firestore`, `auth`, `functions`, `hosting`, `ui`) and the HTTP security headers from TDD §5.2 (`CSP`, `HSTS`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`).
- **Commit 1:** `chore(test): configure vitest, rules-unit-testing, playwright, and firebase emulators`

### Task 2: Shared Schemas (`shared/schemas/`) & Pure Business Logic (`shared/utils/`)
Implement every schema and helper from **TDD v2.1 §2 & §3** using **Zod** (with JSDoc types or TypeScript — match repo conventions cleanly so both Vite and Node 20 Cloud Functions can import them without build friction):
- `shared/schemas/enums.js` (or `.ts`): `Currency`, `MarketplacePlatform`, `ListingFormat` (`PHYSICAL | DIGITAL`), `PaymentStatus`, `FulfillmentStatus`, `ShippingCarrier`.
- `shared/schemas/product.js`: `ProductDocSchema` with `media[]`, optional `directCheckout` (per-variant `stockCount`, explicit `priceCents`, optional `unitQuantity: { count, unit }`, optional `weightGrams`, `VariantFulfillment` discriminated union `IN_STOCK | MADE_TO_ORDER`, optional `personalization: { prompt, maxLengthChars, required }`), `externalListings[]`, `specifications?`, `compliance`, `merchandising?`.
- `shared/schemas/order.js`: `CheckoutIntentSchema`, `OrderDocSchema` (strictly non-null buyer/shipping/consent fields, `shipments[]`, optional `gift: { message? }`), `SupportTicketSchema`, `CustomerCrmSchema`.
- `shared/utils/money.js`: integer-cent subtotal, shipping calculation (configurable threshold/rate, default `$4.99` under `$35.00`, `$0` at `>= $35.00`), free-shipping progress remaining, per-unit cost calculation from `unitQuantity`, currency formatter.
- `shared/utils/orderNumber.js`: Crockford Base32 generator (`TR-26-XXXXXX`, 6 chars from `0123456789ABCDEFGHJKMNPQRSTVWXYZ`, using `crypto.randomBytes`).
- `shared/utils/sanitize.js`: HTML-escape (`& < > " '`), CSV formula-injection neutralizer (prefix `=`, `+`, `-`, `@`, `\t`, `\r` with `'`), PII regex scrubber for support diagnostics (`recentErrors`, `route`), server-side carrier `trackingUrl` builder.
- `shared/utils/stateMachine.js`: Order fulfillment transition guards (`NEW -> PACKED`, `NEW|PACKED -> SHIPPED` requiring carrier + 5–64 char tracking #, `SHIPPED -> DELIVERED`, blocking `DISPUTED` orders from packing/shipping, blocking transitions out of `CANCELLED`).
- **Tests:** 100% unit test coverage in `tests/unit/` covering valid + invalid/impossible states (e.g., `MADE_TO_ORDER` with `stockCount`, negative `priceCents`, XSS payloads, CSV formula injection, boundary `$34.99` vs `$35.00`).
- **Commit 2:** `feat(schemas): add TDD v2.1 Zod schemas, domain utils, and 100% unit tests`

### Task 3: Hardened `firestore.rules` & `firestore.indexes.json` (Emulator-Verified Only)
- Update `firestore.rules` per **TDD v2.1 §5.1**:
  - `isAdmin()` requires `request.auth != null && request.auth.token.email_verified == true && request.auth.token.admin == true`.
  - `products/{sku}`: public read iff `active == true || isAdmin()`; admin write with schema guard.
  - `orders/{orderId}`, `customers/{emailHmac}/{document=**}`, `support_tickets/{id}`: `allow read: if isAdmin(); allow write: if false;`.
  - `checkout_intents/{id}`, `processed_stripe_events/{id}`, `rate_limits/{id}`, `mail/{id}`: `allow read, write: if false;`.
  - `metadata/admin_devices`: `allow read, write: if isAdmin();`.
  - **IMPORTANT:** Keep existing `match /quotes/{document} { allow create: if true; ... }` intact for now (deferred to Milestone 5B).
- Create `firestore.indexes.json` with all 6 composite indexes from TDD §2.6.
- Write comprehensive `@firebase/rules-unit-testing` suite in `tests/rules/firestore.rules.test.js` covering unauthenticated, non-admin authenticated, unverified-email admin, and verified `admin: true` roles across every collection.
- **Commit 3:** `feat(security): add TDD v2.1 firestore.rules, indexes, and rules unit tests`

### Task 4: Seed Script & Storefront Catalog Integration
- Create `scripts/seed-emulator-catalog.mjs`: seeds 7–8 realistic Triya Designs SKUs (derived from `src/data/prototypeCatalog.js`) strictly validated against `ProductDocSchema` (covering `directCheckout` + `externalListings`, marketplace-only digital SKU, hybrid physical + `DIGITAL` companion listing, multi-option variants with linked `mediaId` photos, `IN_STOCK` with low-stock threshold vs. `MADE_TO_ORDER`, and `unitQuantity`).
- Wire `src/firebase.js` to support connecting to the local Firestore/Auth/Functions emulators when `VITE_USE_EMULATORS=true` (never affecting production builds).
- Create a clean catalog service (`src/services/catalogService.js`) that reads active `products` from Firestore (validated through `ProductDocSchema`), with clean graceful fallback to local prototype data if running without emulators so localhost demos always work.
- Create `scripts/set-admin-claim.mjs` (helper script to grant `admin: true` custom claim in emulator or via Admin SDK — never run against prod).
- **Commit 4:** `feat(catalog): add v2.1 emulator seed script and Firestore catalog service`

### Task 5: Playwright E2E Simulation Suite + Visual Screenshots
- Create `tests/e2e/storefront.spec.js` simulating core CUJs against the local Vite dev server:
  1. Storefront browse, category filter, and hybrid `DIGITAL` companion link.
  2. Multi-option variant selection with live photo swap + price update + personalization note.
  3. 1-click Add to Bag on single-option item + free-shipping progress bar flipping to unlocked.
  4. Order Lookup (`/order/lookup`) privacy-safe status view.
  5. "Having Issues?" support modal pre-filling screen context.
  6. Fulfillment prototype view (`/admin/orders`) including Printable Packing Slip (normal vs. gift mode hiding prices).
- Save clean, labeled PNG screenshots to `test-results/screenshots/` (e.g., `01-storefront.png`, `02-variant-modal.png`, `03-bag-free-shipping.png`, `04-order-lookup.png`, `05-support-modal.png`, `06-packing-slip-gift.png`) and record their paths + verification status in `PROGRESS_LOG.md`.
- **Commit 5:** `test(e2e): add Playwright CUJ simulations with visual screenshot capture`

### Optional Stretch (ONLY if Tasks 1–5 are 100% green and logged)
- **Task 6:** Migrate `HashRouter` → `BrowserRouter` in `src/App.jsx` with a root hash-to-path redirect fallback for legacy `#/business`, `#/rishta`, `#/browse` URLs + unit tests.
- **Commit 6:** `feat(router): migrate HashRouter to BrowserRouter with legacy hash fallback`

---

## 3. Logging & Reporting Requirements

After **every** task, append a concise entry to `docs/ecommerce/PROGRESS_LOG.md` containing:
1. Task name, status (`DONE` / `BLOCKED`), and commit SHA.
2. Exact files created/modified.
3. Exact commands run and pass/fail summary (e.g., `vitest: 42/42 passed`, `rules: 18/18 passed`, `playwright: 6/6 passed`, `vite build: 0 errors`).
4. Any edge cases discovered, deviations, or open questions for human review.

When all tasks complete (or if blocked), stop cleanly and output a concise final handoff summary referencing `docs/ecommerce/PROGRESS_LOG.md`.
