# Critical User Journey (CUJ) Walkthroughs — Triya Designs E-Checkout

**Status:** Draft v1 (For Review)  
**Scope:** End-to-end shopper and merchant journeys (product experience only — no technical implementation details).

---

## Buyer Journeys

### CUJ-1: First-Time Guest Buys a Personalized Physical Item
**Persona:** Maya, planning her sister's 30th birthday party.  
**Starting Point:** Lands on the Triya Designs Shop page from Instagram.

1. **Discover & Filter:** Maya filters by **Confetti** and spots *Custom Name Confetti* and *Milestone Age Confetti*. Both show a clear price, lead time (*"Ships in 2–4 business days"*), and a primary **Choose Options** button (plus a subtle *"Also on Etsy"* link underneath).
2. **Configure Options & Variant Photo Switching:** Maya clicks *Custom Name Confetti*. A clean product modal opens showing photos, description, color/pack options (50 / 100 / 200 pieces — updating the price live), and a personalization box (*"Enter the custom name(s) and color preference"*). When she taps **Gold Glitter**, the featured product photo switches immediately to show the gold glitter confetti. She picks **100 Pieces**, types `"Priya — Gold Glitter"`, and clicks **Add to Bag**.
3. **Review Bag & Shipping Incentive:** The shopping bag slides open. Maya sees her item, chosen pack size, and personalization text clearly displayed, plus a progress bar: *"Add \$16.50 more for FREE US shipping."*
4. **1-Click Add to Bag (Single-Option Item):** She closes the drawer and spots *Glitter Diamond Ring Confetti*, which has only one standard pack and no personalization. Instead of **Choose Options**, the card shows **Add to Bag**. Maya clicks it once — the item goes straight into her bag and the bag drawer immediately opens; she bumps quantity to `2` right inside the drawer and sees the progress bar flip to **"You unlocked FREE US shipping!"**
5. **Frictionless Guest Checkout:** Maya clicks **Proceed to Checkout**. She is taken to a branded Triya Designs checkout page (with US domestic shipping confirmed) — no account creation required. She enters her email, US shipping address, and pays via Apple Pay in ~20 seconds.
6. **Instant Reassurance:** She lands on the **Order Confirmation** page showing her Order Number (e.g., `#TR-1042`), full receipt with her personalization note, and expected ship window. Within a minute, she receives a matching confirmation email.
7. **Delivery Tracking:** Two days later, she receives a *"Your Triya Designs order has shipped!"* email with her USPS tracking link.

---

### CUJ-2: Shopper Prefers Etsy / Amazon, Wants a DIY Digital File, or Views a Marketplace-Only Item
**Persona:** Devon, browsing home decor and party items, who either has an Amazon gift card or prefers to cut/print DIY files at home.

1. **Direct + Marketplace Item:** Devon sees *Minimalist Trash & Recycling Icon Decals*. The primary button is **Choose Options** to buy direct, and directly underneath is a clean row: *"Also on: Etsy · Amazon."* Devon clicks **Amazon** and is taken straight to the Triya Designs Amazon listing in a new tab.
2. **Hybrid Physical/Digital Listing:** Devon views a physical party banner/confetti item that also has a downloadable DIY version. Alongside the physical **Choose Options** flow, a subtle companion link appears: *"Prefer to DIY? Get the digital file on Etsy."* Shoppers who want instant printable/cuttable files can click straight through without cluttering the direct-purchase flow.
3. **Marketplace-Only Item:** Devon scrolls to *DIY Desi Wedding Photobooth Props (Printable PDF)*. Since digital downloads are not yet fulfilled on-site, the card cleanly shows **Shop on Etsy** with no confusing disabled buttons or repetitive labels.

---

### CUJ-3: Low Stock, Sold Out & Abandoned Checkout
**Persona:** Priya, shopping for a bridal shower next weekend.

1. **Low Stock Cue:** Priya opens *Glitter Diamond Ring Confetti*, which displays a subtle **"Only 3 left"** badge. She adds 2 packs to her bag.
2. **Abandoned Checkout:** At the payment screen, Priya realizes her credit card is in another room and hits the Back button. She returns cleanly to the store with her bag intact — no charge is made, and no bogus order is sent to Trisha.
3. **Out-of-Stock Protection:** If someone else buys the last 2 packs while Priya is away and she tries to check out later, checkout clearly notifies her (*"Only 1 pack of Glitter Diamond Ring Confetti remains"*) and lets her adjust her bag before paying — preventing an awkward post-purchase cancellation.

---

### CUJ-4: Guest Checks Order Status Later
**Persona:** Maya, wondering if her birthday confetti has shipped.

1. Maya opens her confirmation email and clicks **View Order Status** (or visits the site's Order Lookup page and enters her Order Number + Email).
2. She sees a simple progress tracker: **New → Packed → Shipped → Delivered**, along with her itemized order summary and a clickable **Track Package** button once her shipment is on the way.
3. If something looks off (e.g., she noticed a typo in her address or shipping is delayed), she sees a **"Having issues with this order?"** help action right below her order summary.

---

### CUJ-4B: Shopper Checks FAQ or Reports an Issue ("Having Issues?")
**Persona:** Priya or Maya, looking up shipping/return policies or hitting a snag while browsing, checking out, or reviewing an order.

1. **Check the FAQ Section First:** Before reaching out, the shopper can glance at the storefront's **FAQ section** to get immediate answers on processing/US shipping times, custom/personalized item final-sale rules, the 30-day non-custom return policy, international ordering via Etsy/Amazon, or how to track an order.
2. **Open Help from Any Screen:** If their question isn't answered in the FAQ—or if something goes wrong on the storefront, inside the bag drawer, during checkout, or on Order Lookup—the shopper taps the subtle **"Having Issues?"** link (or **"Having issues with this order?"** on Order Lookup).
3. **Pre-Filled Context:** A clean support modal opens with the current screen already noted automatically (plus their order number if viewing an order), so the shopper never has to explain where they were.
4. **Send Report:** The shopper optionally enters their email address for a reply, types a quick description (e.g., *"Promo button didn't respond"* or *"Need to fix apartment number on #TR-1042"*), and clicks **Send to Support**.
5. **Confirmation & Delivery:** The report is routed directly to `support@triyadesigns.com` with safe screen context attached, and the shopper sees a calm confirmation: *"Thanks — we've sent this to support@triyadesigns.com and will reply soon."*

---

## Merchant Journeys (Trisha)

### CUJ-5: Trisha Receives, Packs & Ships a New Order
**Persona:** Trisha, working in her studio.

1. **Instant Alert:** Seconds after Maya pays, Trisha gets an alert on her phone and an automatic New-Order email: *"New Order #TR-1042 — \$36.50 (3 items)"*.
2. **Calm `To Pack` Queue:** Trisha opens her **Fulfillment Dashboard**, which opens cleanly to the default **`To Pack`** queue. `#TR-1042` appears with the plain-English status: **New**. She opens it and immediately sees:
   - Customer name, email (clickable to open **Customer History** showing past orders, B2B quote requests, uploaded logos/files, and internal notes), and a **one-click Copy Shipping Address** button
   - Line items with **prominently highlighted personalization details**: `"Priya — Gold Glitter"`
   - Shipping method paid (Free Standard US Shipping) and any gift mode / gift message details
3. **Print Packing Slip & Mark Packed:**
   - Trisha clicks **Print Packing Slip / Invoice** in one click to print a clean slip to tuck into the box. *(If the order is marked as a gift, item prices are automatically hidden on the printed slip and the gift message is displayed.)*
   - *Standard flow:* As she wraps the order, she taps **Mark as Packed** (updating the status from **New** to **Packed** so she or a helper knows it is ready for postage).
   - *Fast-track flow:* If the order is ready to ship immediately, she can jump straight from **New** to entering tracking.
4. **Buy Label Separately, Ship & Notify:** Trisha copies the address in one click, purchases her discounted USPS label separately (e.g., via Pirate Ship or USPS), selects **USPS** from the carrier dropdown, pastes the tracking number, optionally adds a friendly note (*"Packed with care — happy birthday Priya!"*), and clicks **Save Tracking & Mark Shipped**.
5. **Automatic Follow-Up & Tracking Access:** The order moves cleanly out of `To Pack` into **Shipped**, the timestamped history logs the tracking number, Trisha sees a **clickable carrier tracking link** right on the order card, and Maya receives her shipping confirmation email with a clickable **Track Package** link. Once delivered, Trisha clicks **Mark as Delivered** to close out the order (**New → Packed → Shipped → Delivered**).

---

### CUJ-6: Trisha Handles a Cancellation or Refund Request
**Persona:** Trisha, responding to a customer who accidentally ordered the wrong non-custom color before shipment.

1. Trisha opens the order in her Fulfillment Dashboard and verifies it hasn't shipped yet.
2. She opens the quiet secondary **Issue Refund / Cancel** action (tucked away from the primary packing controls), chooses **Full Refund** (or **Partial Refund** if adjusting an item), adds an internal reason (*"Customer requested cancellation before shipping"*), and confirms.
3. The refund is processed immediately, the order displays a **Refunded** indicator (and moves to **Cancelled** if unshipped), the customer automatically receives a refund confirmation email, and the order is excluded from active `To Pack` counts and net revenue totals.

---

### CUJ-7: Trisha Updates Inventory or Toggles Direct Checkout
**Persona:** Trisha, preparing for a busy holiday week (e.g., Diwali / Raksha Bandhan).

1. **Stock Update:** Trisha finishes crafting 20 more *Handcrafted Braided Rakhis* and updates the stock count from `3` to `23` — the storefront immediately removes the *"Only 3 left"* warning.
2. **Pause Direct Checkout:** If a particular item becomes too complex to fulfill direct during a rush, Trisha toggles **Direct Checkout: Off** for that single SKU. The storefront immediately falls back to showing its Etsy/Amazon links without taking the product off the site.
