import React from 'react';

const DIWALI_PRODUCTS = [
  {
    name: "Diwali Props",
    description: "DIY Diwali Photobooth Props PDF Print File.",
    imageUrl: "https://i.etsystatic.com/26938878/r/il/d38c89/6419742807/il_794xN.6419742807_v9k3.jpg",
    link: "https://www.etsy.com/shop/TriyaDesigns"
  },
  {
    name: "Desi Directional Signs",
    description: "Printable Diwali party decor.",
    imageUrl: "https://i.etsystatic.com/26938878/r/il/24c637/3461948821/il_794xN.3461948821_s3bb.jpg",
    link: "https://www.etsy.com/shop/TriyaDesigns"
  }
];

function DiwaliShowcase() {
  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 bg-[#FDFBF9] border-t border-[#E9DEC4]">
      <div className="max-w-7xl mx-auto">
        
        {/* Header Block */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-xs font-semibold uppercase tracking-[0.25em] text-[#AA6767]">
            Diwali is around the corner!
          </span>
          <h2 className="text-3xl sm:text-4xl font-serif font-light text-[#B8725C] tracking-wide mt-2">
            Festival of Lights
          </h2>
          <p className="text-sm text-[#5C5C5C] font-light mt-3 leading-relaxed">
            Shop our best-selling cultural props and decor downloads to brighten your celebrations.
          </p>
        </div>

        {/* Products Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {DIWALI_PRODUCTS.map((prod) => (
            <a 
              key={prod.name}
              href={prod.link}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col bg-white rounded-2xl overflow-hidden border border-[#E9DEC4] hover:shadow-xl hover:border-[#B8725C]/35 cursor-pointer transform hover:-translate-y-1 transition-all duration-300"
            >
              {/* Photo Display */}
              <div className="relative w-full aspect-[4/3] bg-[#FDFBF9] overflow-hidden">
                <img
                  src={prod.imageUrl}
                  alt={prod.name}
                  className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-500"
                  loading="lazy"
                />
              </div>

              {/* Details */}
              <div className="p-6 flex flex-col gap-2">
                <h3 className="font-serif text-[#B8725C] text-lg font-normal tracking-wide group-hover:text-[#AA6767] transition-colors">
                  {prod.name}
                </h3>
                <p className="text-xs text-[#5C5C5C] font-light leading-relaxed">
                  {prod.description}
                </p>
              </div>
            </a>
          ))}
        </div>

      </div>
    </section>
  );
}

export default DiwaliShowcase;
