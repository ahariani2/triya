import React, { useState } from 'react';

const TIERS = [
  {
    title: 'Boutique Batch',
    volume: '10-100 pieces',
    price: '$12.50',
    desc: 'Perfect for small businesses, product launches, or small-scale packaging.',
    badge: 'STARTER FAVORITE'
  },
  {
    title: 'Growth Pack',
    volume: '200-500 pieces',
    price: '$98',
    desc: 'Automated bulk discounts applied for recurring branding needs.',
    badge: 'MOST POPULAR'
  },
  {
    title: 'Event Suite',
    volume: '500+ pieces',
    price: '$218',
    desc: 'Tiered wholesale pricing with dedicated production timelines.',
    badge: 'BEST DEAL'
  }
];

export default function Pricing() {
  const [activeTier, setActiveTier] = useState('Growth Pack');

  return (
    <section id="pricing" className="bg-white py-20 md:py-28 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 md:mb-24">
          <span className="font-lato text-xs md:text-sm font-extrabold tracking-[0.25em] text-triya-terracotta mb-4 block uppercase">
            PRICING TIERING
          </span>
          <h2 className="font-serif text-3xl md:text-4xl lg:text-5xl text-triya-espresso leading-tight font-light">
            Built to Scale With Your Business
          </h2>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto items-stretch">
          {TIERS.map((tier) => {
            const isActive = tier.title === activeTier;
            return (
              <div 
                key={tier.title} 
                onClick={() => setActiveTier(tier.title)}
                className={`flex flex-col text-left p-8 lg:p-10 rounded-organic-3xl border-2 transition-all duration-300 relative cursor-pointer ${
                  isActive 
                    ? 'bg-triya-alabaster border-triya-coral shadow-md scale-102 z-10' 
                    : 'bg-white border-triya-apricot/30 shadow-sm hover:shadow-md'
                }`}
              >
                {isActive && (
                  <span className="absolute -top-4 left-1/2 transform -translate-x-1/2 bg-triya-coral text-white font-lato text-[10px] font-extrabold tracking-widest px-4 py-1.5 rounded-full uppercase shadow">
                    {tier.badge}
                  </span>
                )}

                {/* Tier Header */}
                <div className="mb-6">
                  <h3 className="font-serif text-xl lg:text-2xl text-triya-espresso font-normal mb-1">
                    {tier.title}
                  </h3>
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
    </section>
  );
}
