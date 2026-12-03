import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ExternalLink, LifeBuoy } from 'lucide-react';
import SupportIssueModal from '../prototype/SupportIssueModal';

function RetailFooter({ onOpenSupport }) {
  const [isSupportOpen, setIsSupportOpen] = useState(false);

  const handleOpenSupport = () => {
    if (typeof onOpenSupport === 'function') {
      onOpenSupport();
    } else {
      setIsSupportOpen(true);
    }
  };

  return (
    <footer id="contact" className="bg-[#FDFBF9] border-t border-[#E9DEC4] pt-16 pb-10 relative overflow-hidden">
      {/* Decorative backdrop shape */}
      <div className="absolute bottom-0 right-0 w-[25vw] h-[25vw] rounded-full bg-[#F4ECE1]/40 blur-2xl translate-y-1/2 translate-x-1/4 z-0 pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center mb-12">
          {/* Left Column: Honest Support Card */}
          <div className="lg:col-span-7 bg-white p-7 sm:p-9 rounded-3xl border border-[#E9DEC4] shadow-sm w-full">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#AA6767]">
              Customer Care
            </span>
            <h3 className="font-serif text-2xl font-light text-[#B8725C] tracking-wide mt-1.5 mb-3">
              Need Help or Have a Question?
            </h3>
            <p className="text-xs sm:text-sm text-[#2B201D]/75 font-light leading-relaxed mb-6 max-w-xl">
              Have a question about custom personalization, an existing order, or something you spotted in the shop? Send our team a quick note or email us directly.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleOpenSupport}
                className="inline-flex justify-center items-center gap-2 px-6 py-3 bg-[#B8725C] hover:bg-[#9A533E] text-white font-semibold text-xs uppercase tracking-widest rounded-full shadow-sm transition-colors"
              >
                <LifeBuoy className="w-4 h-4" />
                <span>Report an Issue or Ask a Question</span>
              </button>

              <a
                href="mailto:support@triyadesigns.com"
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#FDFBF9] hover:bg-[#F4ECE1] border border-[#E9DEC4] text-[#2B201D] text-xs font-medium rounded-full transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-[#B8725C]" />
                <span>support@triyadesigns.com</span>
              </a>
            </div>
          </div>

          {/* Right Column: Brand & Verified Links */}
          <div className="lg:col-span-5 flex flex-col gap-5 text-center lg:text-left">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#AA6767]">
                Triya Designs
              </span>
              <h2 className="text-2xl sm:text-3xl font-serif font-light text-[#B8725C] tracking-wide leading-tight">
                Handcrafted in small batches
              </h2>
              <p className="text-xs sm:text-sm text-[#2B201D]/75 font-light leading-relaxed">
                Custom hand-lettered confetti, vinyl home decals, and cultural keepsakes shipped from our studio.
              </p>
            </div>

            <div className="flex flex-wrap justify-center lg:justify-start gap-3">
              <a
                href="https://www.etsy.com/shop/TriyaDesigns"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-[#F4ECE1] text-[#2B201D] hover:text-[#B8725C] border border-[#E9DEC4] text-xs font-semibold transition-all shadow-xs"
              >
                <span>Etsy Shop</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#B8725C]" />
              </a>
              <a
                href="mailto:support@triyadesigns.com"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-[#F4ECE1] text-[#2B201D] hover:text-[#B8725C] border border-[#E9DEC4] text-xs font-semibold transition-all shadow-xs"
              >
                <Mail className="w-3.5 h-3.5 text-[#B8725C]" />
                <span>Email Support</span>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Bar: Real Storefront Navigation & Copyright */}
        <div className="border-t border-[#E9DEC4] pt-7 flex flex-col md:flex-row items-center justify-between gap-4 w-full">
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-2 text-[11px] font-semibold text-[#AA6767] uppercase tracking-wider"
          >
            <Link to="/browse" className="hover:text-[#B8725C] transition-colors">
              Shop
            </Link>
            <span className="text-[#E9DEC4]" aria-hidden="true">&bull;</span>
            <Link to="/order/lookup" className="hover:text-[#B8725C] transition-colors">
              Track Order
            </Link>
            <span className="text-[#E9DEC4]" aria-hidden="true">&bull;</span>
            <Link to="/faq" className="hover:text-[#B8725C] transition-colors">
              FAQ
            </Link>
            <span className="text-[#E9DEC4]" aria-hidden="true">&bull;</span>
            <Link to="/policies/returns" className="hover:text-[#B8725C] transition-colors">
              Shipping &amp; Returns
            </Link>
            <span className="text-[#E9DEC4]" aria-hidden="true">&bull;</span>
            <Link to="/policies/terms" className="hover:text-[#B8725C] transition-colors">
              Terms
            </Link>
            <span className="text-[#E9DEC4]" aria-hidden="true">&bull;</span>
            <Link to="/policies/privacy" className="hover:text-[#B8725C] transition-colors">
              Privacy
            </Link>
            <span className="text-[#E9DEC4]" aria-hidden="true">&bull;</span>
            <Link to="/" className="hover:text-[#B8725C] transition-colors">
              B2B Custom Orders
            </Link>
          </nav>

          <p className="text-[11px] text-[#2B201D]/70 font-light text-center">
            &copy; {new Date().getFullYear()} Triya Designs. All rights reserved.
          </p>
        </div>
      </div>

      {isSupportOpen && (
        <SupportIssueModal
          isOpen
          onClose={() => setIsSupportOpen(false)}
          defaultContext="Storefront"
        />
      )}
    </footer>
  );
}

export default RetailFooter;
