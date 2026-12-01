import React from 'react';

const STEPS = [
  {
    number: '01',
    title: 'Send Your Vision',
    desc: 'Fill out our inquiry form and upload your logo. We work with you to ensure your design is optimized for the best possible result.'
  },
  {
    number: '02',
    title: 'The Design Consultation',
    desc: 'We personally review every logo to determine the best method: Die Cut (for bold, clean shapes) or Printed (for intricate details and gradients).'
  },
  {
    number: '03',
    title: 'Digital Proof & Approval',
    desc: "We'll send you a digital mockup showing exactly how your logo will look as a physical product before any manufacturing begins."
  },
  {
    number: '04',
    title: 'Purchase & Production',
    desc: 'Once approved, select your quantity tier. We manufacture your order with precision and ship it directly to your door, ready to use!'
  }
];

export default function Process() {
  return (
    <section id="process" className="bg-triya-alabaster py-20 md:py-28 border-y border-triya-apricot/30 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-10 md:mb-12">
          <span className="font-lato text-xs md:text-sm font-extrabold tracking-[0.25em] text-triya-terracotta mb-4 block uppercase">
            THE PROCESS
          </span>
          <h2 className="font-serif text-3xl md:text-4xl lg:text-5xl text-triya-espresso leading-tight font-light mb-6">
            From Vision to Product
          </h2>
          <p className="font-sans text-base md:text-lg text-triya-espresso/80 leading-relaxed">
            Every logo is unique. We work with you to ensure your design is optimized for the best possible result.
          </p>
        </div>

        {/* Steps Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {STEPS.map((step) => (
            <div key={step.number} className="flex flex-col text-left bg-white p-6 rounded-organic-2xl border border-triya-apricot/20 shadow-sm hover:shadow-md transition-shadow duration-300">
              <span className="font-serif text-4xl lg:text-5xl font-normal text-triya-coral mb-6 block">
                {step.number}
              </span>
              <h3 className="font-serif text-lg lg:text-xl text-triya-espresso font-normal mb-4">
                {step.title}
              </h3>
              <p className="font-sans text-sm md:text-base text-triya-espresso/70 leading-relaxed">
                {step.desc}
              </p>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}
