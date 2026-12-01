import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import PrototypeBar from '../components/prototype/PrototypeBar';
import RetailNavbar from '../components/retail/RetailNavbar';
import RetailFooter from '../components/retail/RetailFooter';

const POLICY_CONTENT = {
  terms: {
    title: 'Terms of Service',
    updated: 'Draft v1 — Policy Version 2026-11-v1',
    sections: [
      {
        heading: '1. Orders & Acceptance',
        body: 'By placing an order on triyadesigns.com, you agree to these Terms of Service and our Shipping & Return Policy. All direct orders are billed in USD and processed securely via Stripe Hosted Checkout.',
      },
      {
        heading: '2. Custom & Personalized Items (Final Sale)',
        body: 'Personalized and made-to-order items (including custom name confetti and milestone age confetti) are crafted specifically to your order notes and are final sale once production begins. Please double-check spelling and color notes before completing checkout.',
      },
      {
        heading: '3. US-Only Direct Shipping & Delivery Timelines',
        body: 'Direct website orders ship to United States addresses only. Estimated processing windows are shown on each product page. If an unexpected delay occurs, we will notify you with a revised ship date and offer a cost-free cancellation and full refund.',
      },
      {
        heading: '4. Decorative Party Use',
        body: 'Paper confetti and vinyl decals are sold as general decorative party supplies and are not toys. Keep small pieces out of reach of small children.',
      },
    ],
  },
  returns: {
    title: 'Shipping & Return Policy',
    updated: 'Draft v1 — Policy Version 2026-11-v1',
    sections: [
      {
        heading: '1. US Shipping Rates & Free Shipping Threshold',
        body: 'Standard US shipping is $4.99 for orders under $35.00 and FREE for orders of $35.00 or more. Applicable sales tax (including shipping tax where required by state law) is calculated at checkout.',
      },
      {
        heading: '2. Processing & Ship Windows',
        body: 'In-stock items ship within 1–2 business days; made-to-order personalized items ship within 2–4 business days. Tracking information is emailed automatically upon shipment.',
      },
      {
        heading: '3. Returns & Final-Sale Policy',
        body: 'Custom and personalized items are final sale and non-returnable. Standard, non-personalized items in unused, original packaging may be returned within 30 days of delivery. Contact support@triyadesigns.com with your order number to initiate a return.',
      },
      {
        heading: '4. Damaged or Incorrect Items',
        body: 'If an item arrives damaged or differs from your order confirmation, email support@triyadesigns.com within 7 days of delivery with a photo and we will promptly replace or refund it.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'Draft v1 — Policy Version 2026-11-v1',
    sections: [
      {
        heading: '1. Information We Collect',
        body: 'When you place an order, we collect your name, email address, shipping address, and order details solely to fulfill your purchase, send transactional updates, and comply with tax recordkeeping requirements. Payment card details are handled exclusively by Stripe and never touch our servers.',
      },
      {
        heading: '2. Service Providers (Subprocessors)',
        body: 'We rely on trusted infrastructure providers to operate our store: Stripe (payments & tax), Google Firebase (database & hosting), Resend (transactional order emails), and Google Analytics 4 (aggregate storefront analytics, honoring Global Privacy Control signals).',
      },
      {
        heading: '3. Data Retention & Gift Privacy',
        body: 'Abandoned checkout sessions expire automatically after 7 days, webhook logs after 90 days, and resolved support tickets after 180 days. Gift recipient shipping addresses are never merged into buyer CRM profiles.',
      },
      {
        heading: '4. Access & Deletion Requests',
        body: 'To request access to or deletion/anonymization of your personal data, email support@triyadesigns.com. We retain only anonymized financial and tax totals required by law.',
      },
    ],
  },
};

function LegalPolicies({ policyKey = 'terms' }) {
  const doc = POLICY_CONTENT[policyKey] || POLICY_CONTENT.terms;

  return (
    <div className="flex flex-col min-h-screen bg-[#FDFBF9] text-[#2B201D]">
      <PrototypeBar />
      <RetailNavbar positionClass="relative z-40 bg-[#FDFBF9]/95 border-b border-[#E9DEC4]/50" />

      <main className="flex-grow py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="space-y-2">
            <Link
              to="/browse"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B8725C] hover:text-[#AA6767]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Shop</span>
            </Link>
            <div className="flex items-center gap-2 text-[#B8725C] pt-1">
              <ShieldCheck className="w-5 h-5" />
              <h1 className="text-3xl font-serif font-light tracking-wide">{doc.title}</h1>
            </div>
            <p className="text-xs text-[#2B201D]/60">{doc.updated}</p>
          </div>

          <div className="p-4 rounded-2xl bg-[#FEF3C7]/70 border border-[#F59E0B]/40 text-xs text-[#92400E]">
            <strong>Draft for Owner Review:</strong> Please review with Trisha and legal/CPA
            advisors before enabling live Stripe Checkout.
          </div>

          <div className="bg-white rounded-3xl border border-[#E9DEC4] p-6 sm:p-8 space-y-6 shadow-xs">
            {doc.sections.map((section) => (
              <section key={section.heading} className="space-y-2">
                <h2 className="font-serif text-lg text-[#B8725C]">{section.heading}</h2>
                <p className="text-xs sm:text-sm text-[#2B201D]/80 leading-relaxed">
                  {section.body}
                </p>
              </section>
            ))}
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-[#B8725C] underline underline-offset-2 pt-2">
            <Link to="/policies/terms">Terms of Service</Link>
            <Link to="/policies/returns">Shipping &amp; Returns</Link>
            <Link to="/policies/privacy">Privacy Policy</Link>
            <Link to="/faq">FAQ</Link>
          </div>
        </div>
      </main>

      <RetailFooter />
    </div>
  );
}

export default LegalPolicies;
