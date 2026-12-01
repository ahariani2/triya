# Legal, Tax & Compliance Plan — Triya Designs Direct E-Commerce

**Status:** Draft v1 (For Review with Trisha)  
**Companion Docs:** [TDD v2](file:///C:/Users/ahari/.gemini/antigravity/brain/db9866a6-31b1-4d12-8031-ff7b9989d2fd/tdd_stripe_firestore.md) · [Risk Register](file:///C:/Users/ahari/.gemini/antigravity/brain/db9866a6-31b1-4d12-8031-ff7b9989d2fd/risk_register_and_mitigations.md)

> [!NOTE]
> This document identifies legal, tax, and regulatory requirements for engineering and business planning. It is **not formal legal or tax advice** — Trisha should confirm sales tax registration/filing with her CPA and review product liability / cosmetic labeling requirements with a qualified advisor before launching live direct sales.

---

## 1. US Sales Tax, Permits & Nexus

Unlike Etsy and Amazon (which act as **Marketplace Facilitators** and automatically collect/remit sales tax on Trisha's behalf), selling direct on `triyadesigns.com` makes **Triya Designs the Merchant of Record**.

### What Stripe Tax Does vs. Does NOT Do
| Responsibility | Handled by Stripe Tax? | What Triya Must Do |
|---|---|---|
| Calculate exact state/county/city sales tax at checkout | **Yes** (~0.5% per taxed txn) | Enable `automatic_tax: { enabled: true }` and assign accurate `stripeTaxCode` per product + shipping (`txcd_92010001`). |
| Monitor economic nexus thresholds in other states (typically \$100k/yr or 200 orders/yr) | **Partially** (monitors Stripe sales only) | Note: Some states also count Etsy/Amazon sales toward the threshold — review annually with CPA. |
| **Obtain a state sales tax permit** | **No** | **Verify Trisha has an active home-state sales tax permit** *before* turning on tax collection (collecting sales tax without a permit is unlawful). |
| **File & remit sales tax returns** | **No** (exports reports only) | File periodic returns (monthly/quarterly, including \$0 returns) manually via the state portal, through a CPA, or via an automated filing partner (e.g., TaxJar / Stripe Tax filing partners). |

### Shipping Taxability & Geography
- **Tax on Shipping:** Many US states tax shipping charges. Our checkout passes Stripe `shipping_options` with `tax_code: "txcd_92010001"` and `tax_behavior: "exclusive"` so Stripe Tax applies the right state rule automatically.
- **Alaska & Hawaii Margin Check:** Stripe's `allowed_countries: ['US']` includes AK and HI. Confirm with Trisha whether flat \$4.99 shipping (or free ≥ \$35) works for AK/HI on heavier items (like glass oil bottles), or whether we should keep flat-rate simple for lightweight confetti/decals first.

---

## 2. Essential Oils & Topical Face Oils — FDA / MoCRA & Insurance

> [!IMPORTANT]
> **Decision for Trisha (Phase 1 Scope):** Should Phase 1 launch with **confetti & stickers/decals first** while Trisha confirms cosmetic labeling & Product Liability insurance for essential oils / face oils, or are her oils already labeled and insured?

### Key Requirements for Direct Topical Oil Sales
1. **Cosmetic vs. Drug Boundary (FD&C Act / MoCRA):**
   - Topical face oils and scented oils are regulated as **cosmetics**.
   - **Never make therapeutic or structure/function claims** in product titles, descriptions, tags, or emails (e.g., avoid *"treats acne"*, *"relieves anxiety/pain"*, *"heals eczema"*). Stick strictly to cosmetic/sensory language (e.g., *"moisturizing botanical face oil"*, *"aromatic essential oil blend"*). Therapeutic claims reclassify a cosmetic as an unapproved new drug.
2. **Labeling & Product Page Disclosures (MoCRA):**
   - Physical labels and product pages should clearly include: **INCI ingredient list** (descending order of predominance), **net weight/volume**, **external-use / dilution / allergy warnings** (e.g., patch-test guidance), and **domestic contact info** for adverse-event reporting (e.g., `support@triyadesigns.com` + business address).
   - Even if Triya qualifies for MoCRA's small-business exemption (<\$1M average annual cosmetic sales), **safety substantiation** and proper cosmetic labeling still apply.
   - *(Future note: If the business ever exceeds 10 employees, California Prop 65 pre-purchase warnings may apply to certain natural botanical constituents.)*
3. **Product Liability Insurance:**
   - Selling topical products directly carries higher skin-reaction/allergy liability than paper confetti. Trisha should confirm she has **Commercial General Liability + Product Liability insurance** covering direct website sales of topical oils before enabling direct checkout on those SKUs.

---

## 3. Storefront Policies & Clickwrap Consent

To make **custom/personalized final-sale rules** enforceable and win chargeback disputes:
1. **Required Storefront Pages (Published before Stage 3 Live Launch):**
   - **Terms of Service** (governing orders, custom/personalized final-sale rules, US-only direct shipping, limitation of liability).
   - **Shipping & Return Policy** (explicitly stating: custom/personalized items are final sale; non-custom items eligible for 30-day returns; US domestic shipping rates & estimated processing windows).
   - **Privacy Policy** (disclosing what data is collected, why, retention periods, deletion/access contact `support@triyadesigns.com`, and subprocessors: **Stripe**, **Google/Firebase**, **Resend**, **Google Analytics 4**, and future carrier tracking providers).
2. **Affirmative Clickwrap at Checkout:**
   - `createCheckoutSession` enables `consent_collection: { terms_of_service: 'required' }` so shoppers must actively check the box agreeing to Triya's Terms & Final-Sale Policy before paying.
   - `orders/{orderId}` permanently records `tosAcceptedAt` and `policyVersion` alongside the immutable `personalizationNote` snapshot as chargeback evidence.
3. **Drip-Pricing / Fee Transparency:**
   - The Bag drawer clearly displays shipping cost (or free-shipping progress) and *"Sales tax calculated at checkout"* **before** redirecting to Stripe (aligning with FTC guidance and state all-in pricing laws such as CA SB 478).

---

## 4. FTC Mail, Internet, or Telephone Order Rule (16 CFR Part 435)

Whenever a store displays a shipping timeframe (e.g., `leadTimeText: "Ships in 2–4 business days"`), the FTC treats it as a **binding ship-by promise**.
- **If an order will be delayed** (including a concurrent oversell or studio backlog), the merchant must notify the buyer **before** the promised ship window expires, provide a **definite revised ship date**, and offer a **cost-free cancellation & full refund** option.
- **Our Lightweight Implementation:**
  1. Use realistic `leadTimeText` buffers (e.g., *"Ships in 2–4 business days"* rather than tight 1-day promises).
  2. Run a daily scheduled Cloud Function (`checkOverdueOrders`) that flags any `paid` unshipped order approaching its promised ship window in `triya-admin`.
  3. Provide a 1-click **"Send Delay Notice"** action in `triya-admin` that emails the buyer a revised ship date and an easy reply-to-cancel-for-full-refund option.

---

## 5. Product Safety (Confetti & Decals — CPSC / CPSIA)

- Party confetti and small decals marketed specifically for **children aged 12 and under** (e.g., *"Toddler 2nd Birthday Confetti"*) can trigger **CPSIA** children's product testing/certification and **FHSA** small-parts choking hazard warnings.
- **Action:** Position general party confetti/decals clearly as **adult/general-use party decor** (*"Decorative party confetti — keep out of reach of small children"*), and avoid marketing untested items as children's products.

---

## 6. Privacy, Data Retention & International Visitors (GDPR / CCPA)

- **Do we need to geo-block Europe?** **No.** US-only shipping already prevents EU fulfillment, and small US businesses below state thresholds (e.g., CCPA's \$25M revenue / 100k consumers) are not subject to full enterprise audit regimes. However, EU/UK visitors can still browse or buy a gift shipped to a US address, so good privacy hygiene protects everyone cleanly:
  1. **Automated Firestore TTLs:** Auto-expire `checkout_intents` (7 days), `processed_stripe_events` (90 days), and resolved `support_tickets` (180 days).
  2. **1-Click Anonymization (`anonymizeCustomerData`):** Admin Cloud Function that scrubs a customer's PII (name, email, address, notes) across `orders`, `customers`, and `support_tickets` upon request while preserving anonymized financial/tax totals for statutory recordkeeping.
  3. **Analytics & Cookies:** Respect `navigator.globalPrivacyControl` (GPC) before initializing GA4, never pass raw `orderNumber` as a GA4 `transaction_id`, and clear `personalizationNote` from `localStorage` on checkout completion.
  4. **Gift Privacy:** Never merge a gift recipient's `shippingAddress` into the buyer's `customers/{emailHash}` CRM profile or accounting CSV exports.

---

## 7. Email Compliance (CAN-SPAM) & PCI DSS

- **CAN-SPAM:** Keep all MVP Resend emails (Order Confirmation, Order Shipped, Refund Confirmation) **strictly transactional** — do not insert promotional coupons or marketing upsells unless a physical business mailing address, unsubscribe link, and prior marketing opt-in are added.
- **PCI DSS v4.0 SAQ-A:** Because all payment fields live on Stripe Hosted Checkout, Triya stays in the lightest **SAQ-A** tier. We will complete Stripe's annual SAQ-A attestation and deploy strict HTTP security headers (`CSP`, `HSTS`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`) on Firebase Hosting.

---

## 8. Pre-Live Launch Checklist (Trisha & Owner)

- [ ] **Sales Tax Permit:** Confirm Trisha has an active home-state sales tax permit and knows her filing cadence (monthly/quarterly).
- [ ] **Stripe Tax Setup:** Register home-state nexus in Stripe Dashboard, verify product `stripeTaxCode`s, and confirm shipping `tax_code` (`txcd_92010001`).
- [ ] **Phase 1 Oils Decision:** Decide whether to launch Phase 1 with confetti + decals first, or include oils after verifying MoCRA labels, drug-claim-free copy, and Product Liability insurance.
- [ ] **Publish Legal Pages:** Live Terms of Service, Shipping & Return (Final-Sale) Policy, and Privacy Policy URLs linked in the storefront footer and Stripe Checkout clickwrap.
- [ ] **Confetti Copy Check:** Ensure confetti/decal listings are positioned as general/adult party decor with appropriate keep-away-from-small-children note.
- [ ] **PCI SAQ-A:** Complete Stripe Dashboard SAQ-A self-assessment before live mode.
