import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const TIERS = [
  {
    title: 'Boutique Batch',
    sizeLabel: 'Small',
    volume: '10-100 pieces',
    price: '$12.50',
    desc: 'Perfect for small businesses, product launches, or small-scale packaging.',
    badge: 'STARTER FAVORITE'
  },
  {
    title: 'Growth Pack',
    sizeLabel: 'Medium',
    volume: '200-500 pieces',
    price: '$98',
    desc: 'Automated bulk discounts applied for recurring branding needs.',
    badge: 'MOST POPULAR'
  },
  {
    title: 'Event Suite',
    sizeLabel: 'Large',
    volume: '500+ pieces',
    price: '$218',
    desc: 'Tiered wholesale pricing with dedicated production timelines.',
    badge: 'BEST DEAL'
  }
];

export default function Pricing() {
  const [activeTier, setActiveTier] = useState('Growth Pack');
  const [touchStart, setTouchStart] = useState(0);
  const [touchEnd, setTouchEnd] = useState(0);

  const activeIdx = TIERS.findIndex(t => t.title === activeTier);

  // Swipe gesture handlers for B2B Pricing cards on mobile viewports
  const handleTouchStart = (e) => {
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > 50;  // Swipe left (next card)
    const isRightSwipe = distance < -50; // Swipe right (prev card)

    if (isLeftSwipe && activeIdx < TIERS.length - 1) {
      setActiveTier(TIERS[activeIdx + 1].title);
    } else if (isRightSwipe && activeIdx > 0) {
      setActiveTier(TIERS[activeIdx - 1].title);
    }

    setTouchStart(0);
    setTouchEnd(0);
  };

  return (
    <section id="pricing" className="bg-white py-20 md:py-28 scroll-mt-20 overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-10 md:mb-20">
          <span className="font-lato text-xs md:text-sm font-extrabold tracking-[0.25em] text-triya-terracotta mb-4 block uppercase">
            PRICING TIERING
          </span>
          <h2 className="font-serif text-3xl md:text-4xl lg:text-5xl text-triya-espresso leading-tight font-light mb-4">
            Built to Scale With Your Business
          </h2>
          <p className="text-[10px] font-lato tracking-[0.25em] text-triya-espresso/45 font-bold block mt-6 uppercase">
            Select Your Package Size:
          </p>
        </div>

        {/* Mobile Tab Selector */}
        <div className="flex md:hidden bg-triya-peach p-1.5 rounded-full border border-triya-apricot/40 max-w-sm mx-auto mb-8 relative z-10 shadow-sm">
          {TIERS.map((tier) => {
            const isActive = tier.title === activeTier;
            return (
              <button
                key={tier.title}
                onClick={() => setActiveTier(tier.title)}
                className={`flex-1 text-center py-3 rounded-full font-lato text-[10px] font-extrabold tracking-widest uppercase transition-all duration-300 ${
                  isActive
                    ? 'bg-triya-coral text-white shadow-md'
                    : 'text-triya-espresso/60 hover:text-triya-espresso'
                }`}
              >
                {tier.sizeLabel}
              </button>
            );
          })}
        </div>

        {/* Pricing Cards Wrap (adds absolute tapping chevrons on mobile) */}
        <div className="relative max-w-xs sm:max-w-sm mx-auto md:max-w-6xl w-full px-4 md:px-0">
          
          {/* Mobile Tap Chevrons */}
          {activeIdx > 0 && (
            <button
              onClick={() => setActiveTier(TIERS[activeIdx - 1].title)}
              className="absolute left-[-12px] sm:left-[-16px] top-1/2 transform -translate-y-1/2 z-20 bg-white/95 hover:bg-white text-triya-espresso w-9 h-9 rounded-full border border-triya-apricot/30 shadow-md flex items-center justify-center transition-all duration-300 md:hidden focus:outline-none"
              aria-label="Previous tier"
            >
              <ChevronLeft className="h-4.5 w-4.5" />
            </button>
          )}

          {activeIdx < TIERS.length - 1 && (
            <button
              onClick={() => setActiveTier(TIERS[activeIdx + 1].title)}
              className="absolute right-[-12px] sm:right-[-16px] top-1/2 transform -translate-y-1/2 z-20 bg-white/95 hover:bg-white text-triya-espresso w-9 h-9 rounded-full border border-triya-apricot/30 shadow-md flex items-center justify-center transition-all duration-300 md:hidden focus:outline-none"
              aria-label="Next tier"
            >
              <ChevronRight className="h-4.5 w-4.5" />
            </button>
          )}

          {/* Pricing Cards Grid / Touch Gesture Area */}
          <div 
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch"
          >
            {TIERS.map((tier) => {
              const isActive = tier.title === activeTier;
              return (
                <div 
                  key={tier.title} 
                  onClick={() => setActiveTier(tier.title)}
                  className={`flex-col text-left p-8 lg:p-10 rounded-organic-3xl border-2 transition-all duration-300 relative cursor-pointer ${
                    isActive 
                      ? 'bg-triya-alabaster border-triya-coral shadow-md scale-102 z-10 flex animate-fade-in' 
                      : 'bg-white border-triya-apricot/30 shadow-sm hover:shadow-md hidden md:flex'
                  }`}
                >
                  {isActive && (
                    <span className="absolute -top-4 left-1/2 transform -translate-x-1/2 bg-triya-coral text-white font-lato text-[10px] font-extrabold tracking-widest px-4 py-1.5 rounded-full uppercase shadow">
                      {tier.badge}
                    </span>
                  )}

                  {/* Tier Header */}
                  <div className="mb-6">
                    <div className="flex items-center gap-2 mb-1.5">
                      <h3 className="font-serif text-xl lg:text-2xl text-triya-espresso font-normal">
                        {tier.title}
                      </h3>
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-triya-coral/10 text-triya-coral border border-triya-coral/20">
                        {tier.sizeLabel}
                      </span>
                    </div>
                    <span className="font-sans text-xs md:text-sm font-semibold tracking-wider text-triya-terracotta/80 uppercase block">
                      {tier.volume}
                    </span>
                  </div>

                  {/* Price */}
                  <div className="mb-6 flex items-baseline">
                    <span className="font-sans text-xs md:text-sm font-bold text-triya-espresso/70 mr-1">Starting at</span>
                    <span className="font-serif text-3xl lg:text-4xl font-normal text-triya-coral">
                      {tier.price}
                    </span>
                  </div>

                  <hr className="border-triya-apricot/20 mb-6" />

                  {/* Description */}
                  <p className="font-sans text-sm md:text-base text-triya-espresso/80 leading-relaxed mb-8 flex-grow">
                    {tier.desc}
                  </p>

                  {/* Action Button */}
                  <div>
                    <a 
                      href="#contact" 
                      onClick={(e) => {
                        e.preventDefault();
                        const element = document.getElementById('contact');
                        if (element) {
                          element.scrollIntoView({ behavior: 'smooth' });
                        }
                      }}
                      className={`w-full block text-center font-lato text-xs font-extrabold tracking-widest py-4 px-6 rounded-full transition-all duration-250 ${
                        isActive
                          ? 'bg-triya-coral hover:bg-triya-terracotta text-white shadow-md'
                          : 'bg-triya-peach hover:bg-triya-apricot/40 text-triya-espresso border border-triya-apricot/40'
                      }`}
                    >
                      ORDER NOW
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

        </div>

      </div>
    </section>
  );
}
