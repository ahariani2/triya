import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, ArrowLeft, ExternalLink } from 'lucide-react';
import RetailNavbar from '../components/retail/RetailNavbar';
import RetailFooter from '../components/retail/RetailFooter';
import { trackTelemetry } from '../utils/telemetry';

const ETSY_SHOP_URL = 'https://triyadesigns.etsy.com';

const FAQ_ITEMS = [
  {
    q: 'Where do you ship direct website orders?',
    a: 'Direct checkout currently ships to the US only — international shoppers can order via our Etsy shop (all 50 US states are eligible for direct checkout on triyadesigns.com).',
    etsyLink: true,
  },
  {
    q: 'How much is US shipping?',
    a: 'Standard US shipping is a flat $4.99 on orders under $35.00, and FREE on orders of $35.00 or more. Sales tax is calculated automatically at checkout.',
  },
  {
    q: 'How long does it take for my order to ship?',
    a: 'Ready-to-ship in-stock items typically ship in 1–2 business days. Personalized and made-to-order confetti ships in 2–4 business days. You will receive tracking by email as soon as your package leaves our studio.',
  },
  {
    q: 'Can I return personalized or custom confetti?',
    a: 'Because custom-cut and personalized items are made specifically for your celebration, they are final sale. Non-custom, unopened items are eligible for return within 30 days of delivery. If your order ever arrives damaged or incorrect, email support@triyadesigns.com and we will make it right.',
  },
  {
    q: 'How do I check my order status?',
    a: 'Visit our Order Lookup page with your order number (e.g., TR-26-XXXXXX) and the email address used at checkout.',
  },
  {
    q: 'Are confetti and decals safe for small children?',
    a: 'Our party confetti and vinyl decals are crafted as decorative adult and general-use party decor. Small paper pieces can pose a choking hazard — please keep out of reach of small children.',
  },
];

function FaqPage() {
  useEffect(() => {
    trackTelemetry('faq_view', { path: '/faq' });
  }, []);

  return (
    <div className="flex flex-col min-h-screen bg-[#FDFBF9] text-[#2B201D]">
      <RetailNavbar positionClass="sticky top-0 z-40 bg-[#FDFBF9]/95 backdrop-blur-md border-b border-[#E9DEC4]/60" />

      <main className="flex-grow py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <Link
              to="/browse"
              onClick={() => trackTelemetry('faq_deflected', { faqId: 'back_to_shop' })}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B8725C] hover:text-[#AA6767]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Shop</span>
            </Link>
            <div className="flex items-center justify-center gap-2 text-[#B8725C] pt-1">
              <HelpCircle className="w-5 h-5" />
              <h1 className="text-3xl sm:text-4xl font-serif font-light tracking-wide">
                Frequently Asked Questions
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[#2B201D]/75 max-w-lg mx-auto">
              Answers on US shipping, custom personalization, processing windows, and returns.
            </p>
          </div>

          <div className="space-y-4">
            {FAQ_ITEMS.map((item) => (
              <div
                key={item.q}
                className="bg-white rounded-2xl border border-[#E9DEC4] p-6 shadow-xs space-y-2"
              >
                <h2 className="font-serif text-lg text-[#B8725C]">{item.q}</h2>
                <p className="text-xs sm:text-sm text-[#2B201D]/80 leading-relaxed">{item.a}</p>
                {item.etsyLink && (
                  <a
                    href={ETSY_SHOP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackTelemetry('etsy_clickout', { format: 'SHOP', platform: 'etsy' })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A533E] hover:text-[#B8725C] underline underline-offset-2 pt-1"
                  >
                    <span>Visit our Etsy shop</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>

          <div className="bg-[#F4ECE1]/60 rounded-2xl border border-[#E9DEC4] p-6 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <p className="font-semibold text-[#3B2A22]">Looking for store policies?</p>
              <div className="flex flex-wrap gap-3 text-[#B8725C] underline underline-offset-2">
                <Link to="/policies/terms">Terms of Service</Link>
                <Link to="/policies/returns">Shipping &amp; Returns</Link>
                <Link to="/policies/privacy">Privacy Policy</Link>
                <Link
                  to="/order/lookup"
                  onClick={() => trackTelemetry('faq_deflected', { faqId: 'order_lookup' })}
                >
                  Track Your Order
                </Link>
              </div>
            </div>
            <a
              href="https://triyadesigns.etsy.com"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackTelemetry('etsy_clickout', { format: 'SHOP', platform: 'etsy' })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#D4C3B0] text-[#3B2A22] font-semibold hover:bg-[#FDFBF9]"
            >
              <span>International? Shop on Etsy</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#B8725C]" />
            </a>
          </div>
        </div>
      </main>

      <RetailFooter />
    </div>
  );
}

export default FaqPage;
