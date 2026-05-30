import React from 'react';
import { Sparkles, Tag, Shirt } from 'lucide-react';

const PRODUCTS = [
  {
    icon: <Sparkles className="h-8 w-8 text-triya-coral" />,
    tag: 'CELEBRATE',
    title: 'Confetti',
    desc: 'Turn your logo into a celebratory moment. We precision-cut your brand shape from premium cardstock or glitter cardstock. Perfect for unboxing experiences and event tables.'
  },
  {
    icon: <Tag className="h-8 w-8 text-triya-coral" />,
    tag: 'APPLY',
    title: 'Decals',
    desc: 'High-quality vinyl for professional packaging. From micro-decals for product boxes to large-scale signage for events and storefronts. Durable, crisp, and easy to apply.'
  },
  {
    icon: <Shirt className="h-8 w-8 text-triya-coral" />,
    tag: 'WEAR',
    title: 'Iron-Ons',
    desc: 'Professional-grade branding for team apparel. Brand your own totes, tees, or aprons with heat-press ready transfers. Washable and long-lasting.'
  }
];

export default function ProductTypes() {
  return (
    <section id="product-types" className="bg-white py-20 md:py-28 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 md:mb-24">
          <span className="font-lato text-xs md:text-sm font-extrabold tracking-[0.25em] text-triya-terracotta mb-4 block uppercase">
            PRODUCT TYPES
          </span>
          <h2 className="font-serif text-3xl md:text-4xl lg:text-5xl text-triya-espresso leading-tight font-light">
            Elevate Your Brand Presentation
          </h2>
        </div>

        {/* Product Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 lg:gap-16">
          {PRODUCTS.map((prod) => (
            <div 
              key={prod.title} 
              className="flex flex-col items-center text-center bg-triya-alabaster p-8 rounded-organic-3xl border border-triya-apricot/20 shadow-sm hover:shadow-md transition-shadow duration-300"
            >
              <div className="mb-6 flex items-center justify-center bg-white p-4 rounded-full shadow-inner">
                {prod.icon}
              </div>
              <span className="font-lato text-xs font-extrabold tracking-widest text-triya-terracotta/75 mb-1 uppercase">
                {prod.tag}
              </span>
              <h3 className="font-serif text-2xl text-triya-espresso font-normal mb-4">
                {prod.title}
              </h3>
              <p className="font-sans text-sm md:text-base text-triya-espresso/70 leading-relaxed max-w-xs">
                {prod.desc}
              </p>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}
