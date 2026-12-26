# Triya Admin — Milestone 4 Unified Fulfillment & B2B Quote-to-Pay Handoff Spec

**Target Repo:** `ahariani2/triya-admin` (`C:\Users\ahari\Projects\triya-admin`)  
**Recommended Branch:** `feat/unified-retail-orders-m4`  
**Unified Firebase Project:** `triya-designs` (Hosting Site 2: `admin.triyadesigns.com` — **Zero-Downtime Dark Launch**)  
**Reference Storefront Repo & Branch:** `ahariani2/triya` (`feat/ecommerce-checkout-m5-prep`)  
**Reference TDD:** `docs/ecommerce/tdd_stripe_firestore.md` (Draft v2.1)

---

## 1. Hard Guardrails & Zero-Downtime Dark Launch Rules

1. **Do NOT break live B2B:** Existing `triya-admin` production (old Firebase project) stays live and untouched until Milestone 5B cutover. All new work targets the unified **`triya-designs`** Firebase project on a preview channel / Hosting Site 2 (`admin.triyadesigns.com`).
2. **Never trust client-side writes to `orders/`, `customers/`, or `support_tickets/`:** Firestore rules enforce strict read-only admin access on `orders/` and `customers/` — all mutations (fulfillment updates, tracking, FTC delay notices, refunds, DSAR anonymization) MUST go through the deployed `triya-designs` Cloud Functions v2 HTTP endpoints with a Firebase Auth ID token (`Authorization: Bearer <idToken>`).
3. **Strict Admin Auth Gate:** Every admin endpoint and Firestore rule verifies `request.auth.token.admin == true && request.auth.token.email_verified == true`. Handle `401`/`403` cleanly with a sign-in / unauthorized screen.
4. **Gift Privacy & Accounting Safety:**
   - Printable Packing Slips in **Gift Mode** (`order.gift?.isGift === true`) MUST hide all line-item prices, subtotals, shipping, tax, and totals, and prominently display `order.gift.message` (if present).
   - Accounting CSV exports MUST use formula-injection escaping (`shared/utils/exportCsv.js` logic) and omit buyer street addresses.

---

## 2. Already-Deployed `triya-designs` Backend API Contracts

Base URL (us-central1): `https://us-central1-triya-designs.cloudfunctions.net`  
All admin endpoints require header: `Authorization: Bearer <firebaseIdToken>` and `Content-Type: application/json`.

### 2.1 `POST /adminUpdateFulfillment`
Transitions order fulfillment status, adds tracking numbers (including split shipments), or sends an FTC 16 CFR 435 delay notice.
- **Request Body:**
  ```json
  {
    "orderId": "string (Firestore doc ID)",
    "action": "MARK_IN_PRODUCTION | ADD_SHIPMENT | MARK_DELIVERED | CANCEL | SEND_DELAY_NOTICE",
    "shipment": {
      "carrier": "USPS | UPS | FEDEX | OTHER",
      "trackingNumber": "string",
      "itemSkus": ["TR-CONF-NAME"]
    },
    "delay": {
      "revisedShipDateText": "e.g. January 5, 2027",
      "reason": "Optional short note"
    },
    "note": "Optional internal audit note"
  }
  ```
- **Server Behaviors to Handle in UI:**
  - Returns **`409 Conflict`** if `order.payment.disputeStatus === 'OPEN'` (dispute lock — disable fulfillment/refund actions and show red Dispute banner).
  - Server generates trusted `trackingUrl` automatically (never send raw URLs from client).
  - Supports **split shipments** (`SHIPPED -> SHIPPED` via `ADD_SHIPMENT`).
  - `SEND_DELAY_NOTICE` sends an idempotent Resend email to the buyer and records an audit entry on `fulfillmentEvents[]`.

### 2.2 `POST /adminIssueRefund`
Issues a full or partial Stripe refund with transactional balance verification and optional pre-ship inventory restock.
- **Request Body:**
  ```json
  {
    "orderId": "string",
    "amountCents": 1450,
    "reason": "requested_by_customer | duplicate | fraudulent",
    "restockInventory": false,
    "note": "Optional internal note"
  }
  ```
- **Server Behaviors to Handle in UI:**
  - Rejects over-refunds (`amountCents > remainingRefundableCents`) and concurrent duplicate refunds (`pendingRefundCents` reservation lock).
  - `restockInventory: true` is only valid for `IN_STOCK` variants before shipment.
  - Triggers Buyer Refund Confirmation email + CRM spend decrement via Stripe `charge.refunded` webhook.

### 2.3 `POST /adminAnonymizeCustomer`
Executes a DSAR / privacy deletion request: scrubs PII across `customers/{emailHmac}`, matching `orders`, and `support_tickets` while retaining tax/accounting totals (`subtotalCents`, `taxCents`, `shippingCents`, `totalCents`, `orderNumber`).
- **Request Body:**
  ```json
  {
    "email": "buyer@example.com",
    "reason": "Customer DSAR deletion request"
  }
  ```
- **UI Requirement:** Require explicit typed confirmation modal (`DELETE`) before invoking.

---

## 3. Firestore Collections to Read (`triya-designs`)

1. **`orders/{orderId}`** (Read-only via Firestore listener for real-time queue)
   - Key fields: `orderNumber` (`TR-26-XXXXXX`), `status` (`PAID | IN_PRODUCTION | SHIPPED | DELIVERED | CANCELLED`), `stripeSessionId` (`cs_test_...` vs `cs_live_...`), `buyer { name, email, phone }`, `shippingAddress { name, line1, line2, city, state, postalCode, country }`, `items[] { sku, title, variantId, variantLabel, quantity, unitPriceCents, personalizationNote? }`, `pricing { subtotalCents, shippingCents, taxCents, totalCents, refundedCents, pendingRefundCents }`, `shipments[] { carrier, trackingNumber, trackingUrl, shippedAt }`, `gift? { isGift, message, hidePrices }`, `payment { disputeStatus }`, `fulfillmentEvents[]`, `createdAt`, `shipByAt`.
   - **Recommended Queue Tabs:** `Action Needed` (`PAID`, `IN_PRODUCTION`), `Overdue` (`shipByAt < now` and not shipped), `Shipped / Delivered`, `Refunded / Disputed`, `All Orders`.
   - Show a subtle **`TEST`** pill whenever `stripeSessionId?.startsWith('cs_test_')`.

2. **`customers/{emailHmac}`**
   - Aggregated repeat-buyer CRM: `email`, `name`, `orderCount`, `totalSpentCents`, `lastOrderAt`, `countedOrderIds[]`. (Never stores gift recipient addresses.)

3. **`support_tickets/{ticketId}`**
   - Buyer-submitted issues from `/faq` & footer `SupportIssueModal`: `email`, `orderNumber?`, `topic`, `message`, `sourceContext`, `status` (`OPEN | RESOLVED`), `createdAt`.

4. **`products/{sku}`**
   - Storefront catalog documents validated by `ProductDocSchema`: `sku`, `title`, `active`, `directCheckout { optionNames, variants[], personalization }`, `externalListings[]`, `compliance { stripeTaxCode, isFinalSale }`.
   - Include a lightweight **Inventory & Active Toggle** view so Trisha can pause a SKU or adjust `IN_STOCK` variant `stockCount` cleanly.

5. **`quotes/{quoteId}`** (Existing B2B Quotes)
   - Keep existing B2B Quote review workflow intact, and prepare a **"Create Stripe Payment Link"** action panel (Phase 2 B2B Quote-to-Pay: custom line items, shipping, 50% deposit vs. 100% upfront, Card + ACH 0.8% capped at $5, B2B tax-exempt toggle).

---

## 4. Required UI Views & Components

1. **Orders Fulfillment Queue & Detail Drawer:**
   - Filter by status, search by `orderNumber` or buyer name/email, overdue badge, `TEST` order badge, dispute lock banner.
   - **Order Detail:** Line items with prominent highlighted `personalizationNote` boxes (never easy to miss!), shipping address with 1-click **"Copy Address for Pirate Ship"** button, shipment timeline (`fulfillmentEvents[]`), and action buttons:
     - *Start Production* (`MARK_IN_PRODUCTION`)
     - *Add Tracking / Ship* (`ADD_SHIPMENT` — supports split shipments)
     - *Send FTC Delay Notice* (`SEND_DELAY_NOTICE`)
     - *Issue Refund* (`adminIssueRefund` modal with partial/full amount + optional pre-ship restock)
     - *Print Packing Slip* (clean `@media print` view that automatically hides all prices when `order.gift?.isGift` is true)
2. **Accounting CSV Export:**
   - Date-range picker → exports formula-safe CSV (`orderNumber`, `createdAt`, `status`, `subtotal`, `shipping`, `tax`, `total`, `refunded`, `net`, `state`, `stripeSessionId` — **zero street addresses**).
3. **Customers & DSAR Tab:**
   - Read-only CRM list + "Run DSAR Anonymization" modal with typed `DELETE` confirmation.
4. **Support Tickets Tab:**
   - List of `support_tickets` with link to associated `orderNumber` (if provided) and status toggle.
5. **Catalog Stock Quick-Manager:**
   - View `products/` SKUs, toggle `active`, and adjust `IN_STOCK` variant `stockCount`.
6. **B2B Quotes Tab (with Payment Link Preview):**
   - Preserve existing B2B Quote viewing/status management + add the **"Generate Payment Link"** modal/drawer ready to wire to `createB2BPaymentLink`.

---

## 5. Firestore Read-Cost Optimization (Delta Sync + Local Cache)
To keep `triya-admin` Firestore reads minimal even when Trisha opens the app dozens of times a day:
- Initialize Firestore with persistent IndexedDB local cache (`initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })`).
- Persist `lastSyncedAt` per collection (`orders`, `products`, `customers`, `support_tickets`, `quotes`) in `localStorage`.
- On startup, hydrate UI immediately from local cache (0 Firestore reads), then attach a delta query (`where('updatedAt', '>', lastSyncedAt)`, capped with `limit(50)`) so Firestore **only bills reads for documents created or modified since the last read**.

## 6. Verification Checklist for Remote Agent PR
- `npm test` (unit tests for order filtering, gift packing slip price-hiding, CSV formula-escaping, and API client auth headers)
- `npm run lint` (0 errors)
- `npm run build` (0 errors)
- Ensure Firebase config reads from env vars (`VITE_FIREBASE_*`) pointing to `triya-designs` without hardcoding secrets or touching the legacy `triya-admin` production project.
