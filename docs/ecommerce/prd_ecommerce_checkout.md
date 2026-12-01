# Product Requirements Document (PRD): Triya Designs Direct E-Checkout & Order Fulfillment

**Status:** Finalized v1  
**Product:** Triya Designs Storefront & Merchant Fulfillment  
**Primary Stakeholders:** Trisha (Shop Owner & Fulfillment Lead), Site Visitors / Retail Buyers  

---

## 1. Purpose & Business Goals

Triya Designs currently drives shoppers from its website to external marketplaces (Etsy, Amazon, Michaels). While marketplaces bring discovery, sending direct website visitors off-site incurs marketplace listing/transaction fees, limits brand control, and creates friction for repeat customers.

### Goals
1. **Enable Direct-to-Consumer (DTC) Purchasing:** Allow shoppers to add eligible products to an on-site shopping bag and complete payment directly on Triya Designs without leaving the site.
2. **Preserve Marketplace Choice:** Continue offering links to Etsy, Amazon, and Michaels alongside direct checkout so shoppers who prefer an existing marketplace account—or items not yet enabled for direct checkout—still have a seamless path to buy.
3. **Streamline Manual Fulfillment for Trisha:** Give Trisha a simple, reliable workflow to receive instant alerts on new paid orders, view shipping details and personalization notes, pack and ship orders with tracking numbers, and handle cancellations or refunds without spreadsheets or guesswork.
4. **Build Buyer Trust:** Deliver a clear, polished boutique shopping experience with transparent shipping costs, accurate stock availability, instant order confirmations, and proactive shipping updates.

### Non-Goals (Phase 1 Launch)
- Automated shipping label purchasing or live carrier rate calculation (Trisha will continue purchasing discounted postage through her preferred carrier workflow, such as Pirate Ship or USPS, and entering tracking numbers).
- Mandatory customer accounts or password sign-up before checkout.
- Subscriptions, wholesale/B2B custom invoice billing (handled separately through the B2B Custom Quote flow), or international direct shipping outside the United States.
- Automated digital file delivery on-site (digital downloads remain Etsy-linked until a dedicated phase).

---

## 2. Target Users & Roles

| Role | Description | Primary Needs |
|---|---|---|
| **Retail Shopper** | Party hosts, gift buyers, celebrants, and repeat Triya customers visiting the site. | Browse products clearly, select options (colors, pack sizes), enter personalization notes, see lead times and total cost upfront, check out in under 60 seconds as a guest without creating an account, and receive email updates with tracking. |
| **Brand / Corporate Shopper** | Small businesses and brands ordering custom logo confetti, branded decals, or event packs in bulk. | Easily discover custom-branded offerings, order standard bulk packs directly or transition smoothly into custom quote requests with uploaded logos/artwork, and rely on consistent business-ready fulfillment and invoices. |
| **Shop Owner / Fulfiller (Trisha)** | Business owner managing handmade production, packing, and shipping. | Instant visibility into new paid orders, clear display of custom personalization requests, one-click printable packing slips/invoices, simple step-by-step fulfillment status updates, unified customer history, easy refund handling, and granular control over direct checkout availability. |

---

## 3. Product Requirements

### 3.1 Product Catalog & Granular Controls
- **Initial Phase 1 Direct-Checkout Catalog:** Direct checkout launches with Trisha's **top 5–10 selling physical confetti listings, stickers/decals, and essential oil blends / face oils** (pending legal/insurance review for oils). Digital downloads remain Etsy-linked for Phase 1.
- **Hybrid Availability:** Each product can independently be configured as:
  - **Direct-Only:** Website-exclusive items purchased directly on Triya Designs with no external marketplace links shown.
  - **Direct + Marketplace:** Shoppers can add to cart directly on-site *or* click through to Etsy / Amazon / Michaels.
  - **Marketplace-Only:** Shoppers see clean links to purchase on Etsy / Amazon / Michaels (e.g., digital downloads or items Trisha prefers to keep on marketplaces for now).
  - **Hidden / Archived:** Temporarily removed from the storefront without deleting historical order records.
- **Hybrid Physical/Digital Listings:** Physical products that also have a DIY digital counterpart can display a subtle companion link (e.g., *"Prefer to DIY? Get the digital file on Etsy"*), allowing shoppers to choose between a shipped physical product or an instant DIY file on Etsy without cluttering the page.
- **Simple Inventory & Catalog Management:** Trisha can toggle Direct Checkout on or off, update stock counts, or mark items **Sold Out** / **Made to Order** directly from her admin app without editing raw spreadsheets or databases.
- **Inventory & Lead-Time Modes:**
  - **Lead Times on All Physical Products:** **Every physical product**—whether **In Stock** or **Made to Order**—must display an expected processing/shipping lead time (e.g., *"Ships in 1–2 business days"* for In Stock items, or *"Made to order · Ships in 2–4 business days"* for Made to Order items) so buyers always know when to expect dispatch.
  - **In Stock:** Tracks remaining quantity; automatically prevents overselling when quantity reaches zero.
  - **Low Stock Indicator:** Displays a subtle urgency cue (e.g., *"Only 3 left"*) when remaining inventory drops below a configurable threshold.
  - **Made to Order:** Always available for purchase without a fixed stock count, displaying its expected processing/lead time.
  - **Sold Out:** Disables direct "Add to Cart" while keeping marketplace links available (if applicable).
- **Multi-Option Variants, Per-Variation Pricing & Linked Photos:** Products can have **multiple selectable option groups** (e.g., **Color** + **Pack Size**, or **Scent** + **Bottle Size**), where each variation combination can carry its own **per-variation price** and **linked photos** that update automatically based on the shopper's selected options.
- **Personalization Notes:** Eligible products (such as Custom Name Confetti or Milestone Age Confetti) can enable a shopper text input with a custom prompt and character limit. Personalization notes must travel with the item into the bag, checkout summary, order receipt, and Trisha's fulfillment view.

### 3.2 Storefront & Shopping Bag
- **Direct-First Presentation:** For direct-checkout-enabled items, direct purchase is the primary action; external marketplace links appear cleanly as secondary options without visual clutter.
- **Single-Variation 1-Click Add to Bag:** Products with no selectable options and no personalization display an **"Add to Bag"** button directly on the product card. Clicking it immediately adds the item and opens the bag drawer in one click. Products with variants or personalization display **"Choose Options"** to open the product configuration view.
- **Variant Photo Switching:** Selecting a color or style option immediately updates the featured product photo to match that choice (falling back to the main product photo if an option has no separate image).
- **Search, Filter & Sort:** Shoppers can search by keyword, filter by category/tag, and sort by popularity, price, or title.
- **Persistent Shopping Bag:** Items in the bag remain saved if the shopper refreshes or returns later on the same device.
- **Bag Drawer:** Displays every item's photo, title, chosen variant, personalization note, quantity controls, remove action, live subtotal, and a **Free Shipping Progress Indicator** (e.g., *"Add $X.XX more for free US shipping"*).

### 3.3 Pricing, Shipping & Checkout
- **Guest-First Checkout:** Shoppers are never forced to create an account or remember a password to buy.
- **Pricing Integrity:** Displayed prices, variant adjustments, shipping fees, and taxes are always authoritative and cannot be altered by the shopper.
- **US Domestic Shipping Only:** Direct checkout ships exclusively within the United States—non-US shipping addresses are blocked at checkout, and international shoppers are clearly guided on the storefront and FAQ to purchase through **Etsy or Amazon**, which automatically handle international VAT, duties, and customs.

#### Shipping & Pricing Strategy Comparison (For Trisha's Review)

| Option | Pricing & Shipping Structure | Pros | Cons / Considerations |
|---|---|---|---|
| **Option 1 (Recommended)** | **Equal Etsy prices** + **Free US Shipping over $35** ($4.99 flat rate under $35) | Matches price expectations for shoppers comparing against Etsy; $35 threshold naturally encourages adding a second item (higher Average Order Value); protects profit margin on low-priced single items; saves ~7–12% in marketplace fees compared to Etsy. | Shoppers ordering a single small item under $35 pay $4.99 shipping. |
| **Option 2** | **Higher item prices** (shipping cost baked in) + **Free Shipping Always** | Zero shipping sticker shock at checkout; simple "Free Shipping" banner site-wide. | Item prices look noticeably higher than Etsy/Amazon on lower-priced items ($11–$15 confetti/decals); multi-item buyers effectively overpay shipping baked into every item. |

- **Optional Gift Mode:** Shoppers can mark an order as a gift during checkout and include an optional gift message (printed on the packing slip, with item prices automatically hidden on the packing slip).
- **Sales Tax:**
  - At launch, Triya Designs registers and collects sales tax in its **physical-nexus home state**.
  - Automated tax calculation monitors **economic nexus thresholds** in other US states (typically **~$100,000/year in sales or 200 orders/year** per state) and generates state-by-state filing reports as the business grows.
  - Applicable tax is calculated accurately based on product category and delivery state and shown transparently before payment (typical automated tax service fee is **~0.5% per taxed order**).
- **Payment Methods:** Support major credit/debit cards and express wallets (Apple Pay / Google Pay) through a trusted, branded hosted checkout experience.
- **Confirmed Return & Final Sale Policy:**
  - **Custom & Personalized Items:** **Final sale** (non-returnable and non-refundable once production begins, unless damaged or misprinted by Triya Designs).
  - **Non-Custom Items:** Eligible for a **30-day post-delivery return policy**, with the **buyer covering return shipping**.
  - Clear return, cancellation, and final-sale terms are displayed prior to payment and in the storefront FAQ.

### 3.4 Post-Purchase Buyer Experience
- **Order Confirmation Page:** Immediately after payment, shoppers see a clear receipt with their Order Number, itemized summary (including variants and personalization notes), shipping address, and expected fulfillment timeline.
- **Customer Emails:**
  1. **Order Confirmation:** Sent immediately upon payment as a branded Triya Designs email with the Order Number, full itemized receipt (including variants and personalization notes), gift status (if applicable), and contact info for questions.
  2. **Order Shipped:** Sent when Trisha enters a carrier and tracking number, including a clickable tracking link.
  3. **Order Cancelled / Refunded:** Sent if Trisha cancels an order or issues a full or partial refund.
- **Order Status Lookup:** Shoppers can check their order anytime using their Order Number and email address without needing an account. The lookup view displays:
  - Order Number and order date
  - 4-step status progress bar (`New` → `Packed` → `Shipped` → `Delivered`)
  - Itemized list (including chosen variants and personalization notes) and total paid
  - General destination (`City, State & ZIP` — never the full street address, to protect buyer privacy)
  - Carrier and a clickable **Track Package** button once shipped
  - **"Having issues with this order?"** support button

### 3.5 Merchant Fulfillment Workflow (Trisha)
- **Fulfillment Home (Existing Admin App):** Order fulfillment, customer history, and catalog/inventory controls live directly inside Trisha's existing admin app alongside her B2B quote workflow—no separate portal or extra login required.
- **Instant New-Order Alerts & Email:** Whenever a new paid order arrives, Trisha receives both:
  - An instant push alert showing customer name, item count, and order total.
  - An **automatic New-Order email notification** containing the order summary, personalization notes (and gift message, if any), and a direct link to open the order in her admin app.
- **Calm Default Queue & Plain-English Statuses:** Each order follows one clear progression: **`New`**, **`Packed`**, **`Shipped`**, **`Delivered`**, and **`Cancelled`** (with a **`Refunded`** indicator displayed whenever a partial or full refund has been issued). The fulfillment screen opens by default to the active **`To Pack`** queue (showing `New` and `Packed` orders), with clean filter tabs for `Shipped`, `Delivered`, and `Cancelled`.
- **Order Detail & Printable Packing Slip / Invoice:** Displays customer contact details, full shipping address with **one-click Copy Shipping Address**, payment breakdown, **prominently highlighted personalization notes**, gift mode indicator & gift message, timestamped status history, **private internal order notes** (visible only to Trisha and never shown to the customer), and a **one-click Printable Packing Slip / Invoice** button. The printable packing slip includes:
  - Triya Designs logo & website link (`triyadesigns.com`)
  - Order Confirmation #
  - Recipient shipping name & full shipping address
  - Itemized product list with variants, personalization notes, and prices
  - **Automatic Gift Mode formatting:** When an order is marked as a gift, the packing slip automatically **hides all item prices & totals** and prints the customer's **gift message** cleanly.
- **MVP Shipping Workflow & Streamlined Actions:**
  - **Mark as Packed (Optional):** Moves the order from `New` to `Packed` so Trisha (or a helper) knows it is wrapped and ready for postage.
  - **Manual Label Purchase + Fast-Track Tracking Entry (`Shipped`):** For MVP, Trisha purchases discounted shipping labels separately using her preferred workflow (e.g., **Pirate Ship** or **USPS**), then selects the carrier (USPS, UPS, FedEx, DHL, or Other) and enters the tracking number (with an optional customer note). Saving marks the order `Shipped` in a single step, emails the buyer with tracking details, and gives Trisha a **direct clickable link to open the carrier's tracking page** from the shipped order view.
  - **Mark as Delivered:** Closes out the order lifecycle (until automated carrier delivery tracking is added as a fast-follow).
  - **Quiet Secondary Refund & Cancellation Placement:** **Issue Refund / Cancel** (full or partial) is intentionally tucked into a quiet secondary menu/section away from the primary packing controls to prevent accidental clicks during daily fulfillment. Issuing a full refund updates the order with a `Refunded` indicator (and `Cancelled` if not yet shipped) and notifies the buyer automatically.
- **Customer History & Files View:** Clicking a customer's name or email opens a unified profile showing their **past retail orders, B2B quote requests, uploaded logos/files, and Trisha's internal notes** in one place—making repeat-buyer and brand/corporate support effortless.
- **Order History CSV Export & Basic Stats:** Trisha can **export order history to CSV** (for accounting, tax filing, or spreadsheet backups) and view basic performance metrics (**order count, gross/net revenue, average order value (AOV), and top-selling items**).

### 3.6 Shopper Support (FAQ & "Having Issues?")
- **Self-Service FAQ Section:** A clear, scannable **FAQ section** accessible from the storefront and support links covering:
  - Expected processing & US shipping times (and free shipping threshold)
  - Custom & personalized order **final-sale** rules
  - **30-day return policy** for non-custom items (buyer covers return shipping)
  - **International orders** (directing non-US shoppers to Triya Designs on Etsy or Amazon)
  - How to look up and track an order
- **Always-Available "Having Issues?" Help Entry Point:** Alongside the FAQ, a subtle **"Having Issues?"** link/button is accessible from the storefront, shopping bag drawer, checkout handoff/error state, and order lookup page.
- **Context-Aware Support Modal:** Opening the modal automatically pre-fills which screen the shopper is currently on (along with helpful non-sensitive context such as their order number if viewing an order), collects an optional reply email address and a free-text description of the issue, and routes the report directly to `support@triyadesigns.com` with an immediate confirmation message.

---

## 4. Success Metrics
- **Conversion:** % of shoppers who add an item to the bag and complete checkout.
- **Direct vs. Marketplace Mix:** Share of site clicks resulting in direct checkout vs. outbound Etsy/Amazon clicks.
- **Fulfillment Velocity:** Median time from order paid → marked shipped.
- **Reliability:** Zero duplicate charges, zero oversold items, and 100% of paid orders appearing in Trisha's fulfillment queue within seconds.

---

## 5. Open Product Questions for Trisha
1. **Shipping Strategy Selection:** Confirm **Option 1** (Same Etsy prices + Free US Shipping over $35 / $4.99 under $35 — Recommended) vs. **Option 2** (Higher prices with shipping baked in + Free Shipping Always) from the comparison table in Section 3.3.
2. **Initial Direct Catalog:** Confirm the exact **top 5–10 physical items** (confetti, stickers/decals, and essential oil blends / face oils) to enable for Phase 1 direct checkout launch.

---

## 6. Future / Post-MVP Ideas (Out of Scope for Launch)
- **Automatic `"Delivered"` status updates via carrier tracking** *(Fast-Follow — automatically marks orders `Delivered` when carrier confirms drop-off; estimated ~$0.01–$0.02 per order tracking fee)*
- **Personalization file uploads on retail product pages** (e.g., direct logo/image uploads for Custom Logo Confetti and branded packs)
- **In-app discounted shipping label purchasing** (buy & print USPS/UPS labels directly inside the admin app without switching to Pirate Ship)
- **"X people have this in cart" social proof indicator**
- **On-site instant digital download delivery** (fulfilling printable PDFs/SVGs directly without routing to Etsy)
- **International direct shipping** (expanding beyond US-only checkout once cross-border duties/VAT workflows are ready)
