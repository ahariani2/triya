import React from 'react';
import { Upload } from 'lucide-react';

function B2BFavors() {
  return (
    <section id="business" className="py-16 px-4 sm:px-6 lg:px-8 bg-[#FDFBF9]">
      <div className="max-w-7xl mx-auto">
        <div className="bg-[#DDC4AC]/20 rounded-3xl border border-[#E9DEC4] overflow-hidden shadow-sm hover:shadow-md transition-all duration-300">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center p-8 sm:p-12">
            
            {/* Image Column */}
            <div className="md:col-span-5 flex justify-center">
              <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden border border-[#E9DEC4] shadow-sm bg-white">
                <img 
                  src="https://triyadesigns.carrd.co/assets/images/image02.jpg?v=17e8d6b8" 
                  alt="Custom event logo confetti favors" 
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                />
              </div>
            </div>
            
            {/* Copy & Button Column */}
            <div className="md:col-span-7 flex flex-col items-center md:items-start text-center md:text-left gap-4">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#AA6767]">
                Custom Event Branding
              </span>
              <h2 className="text-2xl sm:text-3xl font-serif font-light text-[#B8725C] tracking-wide leading-tight">
                Looking for favors for your business event?
              </h2>
              <p className="text-base sm:text-lg text-[#5C5C5C] font-light tracking-wide">
                Let's create something custom.
              </p>
              
              <div className="mt-4 w-full sm:w-auto">
                <a
                  href="https://www.etsy.com/listing/1751446713/custom-printed-logo-confetti"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex justify-center items-center gap-2.5 w-full sm:w-auto px-8 py-3.5 bg-white border border-[#E9DEC4] hover:border-[#B8725C] text-[#5C5C5C] hover:text-[#B8725C] font-medium rounded-full shadow-sm hover:shadow-md hover:scale-105 transition-all duration-300 text-sm tracking-wider uppercase"
                >
                  <Upload className="w-4 h-4 text-[#B8725C]" />
                  Order your custom confetti now
                </a>
              </div>
            </div>

          </div>
        </div>
      </div>
    </section>
  );
}

export default B2BFavors;
