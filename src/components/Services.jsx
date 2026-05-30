import React from 'react';

export default function Services() {
  return (
    <section id="services" className="bg-triya-alabaster py-20 md:py-28 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 md:mb-24">
          <span className="font-lato text-xs md:text-sm font-extrabold tracking-[0.25em] text-triya-terracotta mb-4 block uppercase">
            OUR CONFETTI STYLES
          </span>
          <h2 className="font-serif text-3xl md:text-4xl lg:text-5xl text-triya-espresso leading-tight font-light">
            Which Confetti Style is Right for You?
          </h2>
        </div>

        {/* Comparison Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-16">
          
          <div className="flex flex-col bg-white p-8 lg:p-12 rounded-organic-3xl shadow-sm hover:shadow-md transition-shadow duration-300">
            {/* Image container */}
            <div className="overflow-hidden rounded-organic-2xl mb-8 aspect-[4/3]">
              <img 
                src="https://business.triyadesigns.com/assets/images/image03.jpg" 
                alt="Printed Custom Logo Confetti with intricate colors and shapes" 
                className="w-full h-full object-cover transform hover:scale-103 transition-transform duration-500"
                loading="lazy"
              />
            </div>
            
            {/* Content */}
            <div className="flex flex-col flex-grow text-left">
              <span className="bg-triya-peach text-triya-terracotta font-lato text-xs font-bold tracking-widest px-3 py-1.5 rounded-full w-max mb-4 uppercase">
                Multi-Color &amp; Intricate
              </span>
              <h3 className="font-serif text-2xl lg:text-3xl text-triya-espresso font-normal mb-4">
                Printed Confetti
              </h3>
              <p className="font-sans text-base text-triya-espresso/80 leading-relaxed mb-8 flex-grow">
                Best for logos with gradients, fine lines, or multiple colors. 
                We print your logo onto white cardstock and precision-cut the border.
              </p>
              
              {/* Etsy PDP Link */}
              <div>
                <a 
                  href="https://www.etsy.com/shop/TriyaDesigns" 
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-center bg-triya-coral hover:bg-triya-terracotta text-white font-lato text-xs font-extrabold tracking-widest px-6 py-3.5 rounded-full transition-all duration-250 transform hover:scale-102"
                >
                  View on Etsy
                </a>
              </div>
            </div>
          </div>

          <div className="flex flex-col bg-white p-8 lg:p-12 rounded-organic-3xl shadow-sm hover:shadow-md transition-shadow duration-300">
            {/* Image container */}
            <div className="overflow-hidden rounded-organic-2xl mb-8 aspect-[4/3]">
              <img 
                src="https://business.triyadesigns.com/assets/images/image02.jpg" 
                alt="Die-Cut silhouette solid and glitter confetti shapes" 
                className="w-full h-full object-cover transform hover:scale-103 transition-transform duration-500"
                loading="lazy"
              />
            </div>

            {/* Content */}
            <div className="flex flex-col flex-grow text-left">
              <span className="bg-triya-peach text-triya-terracotta font-lato text-xs font-bold tracking-widest px-3 py-1.5 rounded-full w-max mb-4 uppercase">
                One-Color &amp; Textured
              </span>
              <h3 className="font-serif text-2xl lg:text-3xl text-triya-espresso font-normal mb-4">
                Die-Cut Confetti
              </h3>
              <p className="font-sans text-base text-triya-espresso/80 leading-relaxed mb-8 flex-grow">
                Best for bold, minimalist silhouette logos. 
                We physically cut your logo's unique shape directly out of premium glitter or non-glitter cardstock for a premium look.
              </p>

              {/* Etsy PDP Link */}
              <div>
                <a 
                  href="https://www.etsy.com/shop/TriyaDesigns" 
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-center bg-triya-coral hover:bg-triya-terracotta text-white font-lato text-xs font-extrabold tracking-widest px-6 py-3.5 rounded-full transition-all duration-250 transform hover:scale-102"
                >
                  View on Etsy
                </a>
              </div>
            </div>
          </div>

        </div>

      </div>
    </section>
  );
}
