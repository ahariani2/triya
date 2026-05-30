import React, { useState } from 'react';

function RetailFooter() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (email.trim() !== '') {
      // Simulate newsletter list registration
      setSubmitted(true);
      setEmail('');
    }
  };

  return (
    <footer id="inquire" className="bg-[#FDFBF9] border-t border-[#E9DEC4] pt-16 pb-12 relative overflow-hidden">
      
      {/* Absolute Sand decorative backdrop shape */}
      <div className="absolute bottom-0 right-0 w-[25vw] h-[25vw] rounded-full bg-[#F4ECE1]/40 blur-2xl translate-y-1/2 translate-x-1/4 z-0"></div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-8 items-start mb-12">
          
          {/* Brand Intro Column */}
          <div className="md:col-span-4 flex flex-col items-start">
            <span className="font-serif text-2xl font-light tracking-wide text-[#B8725C] mb-4">
              Triya <span className="font-normal font-sans text-sm uppercase tracking-[0.2em] text-[#AA6767]">Designs</span>
            </span>
            <p className="text-xs text-[#2B201D] font-light leading-relaxed max-w-xs mb-6">
              Mindfully designing handcrafted physical treasures and clean digital cut-files since 2013. Celebrating slow craft, quality details, and lifetime milestones.
            </p>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#AA6767]">
              📍 Athens, Georgia, USA
            </div>
          </div>

          {/* Directory Links Column */}
          <div className="md:col-span-4 grid grid-cols-2 gap-6">
            <div>
              <h4 className="font-serif text-sm font-semibold uppercase tracking-wider text-[#B8725C] mb-4">
                Shop
              </h4>
              <ul className="space-y-2.5">
                <li>
                  <a href="#shop" className="text-xs text-[#2B201D] font-light hover:text-[#B8725C] transition-colors">
                    All Collections
                  </a>
                </li>
                <li>
                  <a href="https://www.etsy.com/shop/TriyaDesigns" target="_blank" rel="noreferrer" className="text-xs text-[#2B201D] font-light hover:text-[#B8725C] transition-colors">
                    Etsy Handmade Shop
                  </a>
                </li>
                <li>
                  <a href="https://www.etsy.com/shop/TriyaDigitalDesigns" target="_blank" rel="noreferrer" className="text-xs text-[#2B201D] font-light hover:text-[#B8725C] transition-colors">
                    Etsy Digital Downloads
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-serif text-sm font-semibold uppercase tracking-wider text-[#B8725C] mb-4">
                Services
              </h4>
              <ul className="space-y-2.5">
                <li>
                  <a href="#/business" className="text-xs font-semibold text-[#B8725C] hover:text-[#AA6767] transition-colors flex items-center gap-1">
                    B2B & Logo Orders &rarr;
                  </a>
                </li>
                <li>
                  <a href="#story" className="text-xs text-[#2B201D] font-light hover:text-[#B8725C] transition-colors">
                    About the Artist
                  </a>
                </li>
                <li>
                  <a href="mailto:trisha@triyadesigns.com" className="text-xs text-[#2B201D] font-light hover:text-[#B8725C] transition-colors">
                    trisha@triyadesigns.com
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Email Subscription List Column */}
          <div className="md:col-span-4 flex flex-col items-start bg-white p-6 rounded-2xl border border-[#E9DEC4] shadow-sm">
            <h4 className="font-serif text-sm font-semibold uppercase tracking-wider text-[#B8725C] mb-2">
              Join Our Newsletter
            </h4>
            <p className="text-[11px] text-[#2B201D] font-light leading-relaxed mb-4">
              Get creative tutorials, SVG cut-file promotions, and updates on new collection launches straight to your inbox.
            </p>
            
            {submitted ? (
              <div className="p-3 bg-[#98A895]/15 border border-[#98A895]/30 rounded-xl text-[#2b592b] text-[11px] font-medium w-full text-center">
                ✨ Success! Thank you for subscribing.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2 w-full">
                <input
                  type="email"
                  required
                  placeholder="Enter email..."
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FDFBF9] border border-[#E9DEC4] rounded-full text-xs focus:outline-none focus:border-[#B8725C] transition-all placeholder-[#2B201D]/45"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#B8725C] hover:bg-[#AA6767] text-white font-medium text-xs uppercase tracking-wider rounded-full shadow transition-all duration-300 flex-shrink-0"
                >
                  Subscribe
                </button>
              </form>
            )}
            
            <span className="text-[10px] text-[#AA6767]/75 mt-3 block">
              Manage updates direct at <span className="underline cursor-pointer">emails.triyadesigns.com</span>
            </span>
          </div>

        </div>

        {/* Brand Copyright Divider & Subsites Catalog */}
        <div className="border-t border-[#E9DEC4] pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 w-full">
          
          {/* Subsites catalog */}
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-[10px] font-semibold text-[#AA6767] uppercase tracking-wider">
            <a href="#/" className="hover:text-[#B8725C] transition-colors">triyadesigns.com</a>
            <span className="text-[#E9DEC4]">&bull;</span>
            <a href="#/business" className="hover:text-[#B8725C] transition-colors">business.triyadesigns.com</a>
            <span className="text-[#E9DEC4]">&bull;</span>
            <span className="opacity-50 cursor-not-allowed">rishta.triyadesigns.com</span>
            <span className="text-[#E9DEC4]">&bull;</span>
            <span className="opacity-50 cursor-not-allowed">digital.triyadesigns.com</span>
          </div>

          <p className="text-[10px] text-[#2B201D] font-light">
            &copy; {new Date().getFullYear()} Triya Designs. All rights reserved.
          </p>

        </div>
      </div>
    </footer>
  );
}

export default RetailFooter;
