import React from 'react';

const SUB_BRANDS = [
  {
    name: "Triya Designs",
    tagline: "Beautiful Physical goods",
    description: "This is where it all began. Triya Designs is our home for beautiful, physical goods crafted with care. From vibrant confetti and custom apparel to durable vinyl stickers, every item is made to bring a smile to your face.",
    imageUrl: "https://triyadesigns.carrd.co/assets/images/image03.jpg?v=17e8d6b8",
    link: "#browse"
  },
  {
    name: "Triya Digital Designs",
    tagline: "Instant Digital Files",
    description: "Unleash your inner crafter with our massive library of digital designs. Born from the high demand for our physical products, TriyaDigitalDesigns offers instant SVG and PNG downloads perfect for Cricut, Silhouette, and other cutting machines. Your next project starts here.",
    imageUrl: "https://triyadesigns.carrd.co/assets/images/image01.jpg?v=17e8d6b8",
    link: "#/digital"
  },
  {
    name: "Triya Essentials",
    tagline: "Natural Wellness",
    description: "Discover our curated collection of essential oil-based wellness products. Centered around self-care and natural ingredients, Triya Essentials offers thoughtfully blended items designed to soothe, refresh, and rejuvenate your mind and body.",
    imageUrl: "https://triyadesigns.carrd.co/assets/images/image08.jpg?v=17e8d6b8",
    link: "https://www.etsy.com/shop/TriyaDesigns"
  },
  {
    name: "Rishta by Triya",
    tagline: "Cultural Celebrations",
    description: "\"Rishta,\" meaning relationship, is our special collection dedicated to celebrating South Asian culture and festivals. Here you'll find beautifully designed items for holidays like Diwali, Raksha Bandhan, Weddings, and other special moments that connect us to our heritage.",
    imageUrl: "https://triyadesigns.carrd.co/assets/images/image09.jpg?v=17e8d6b8",
    link: "#/rishta"
  }
];

function SubBrands() {
  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 bg-[#FDFBF9] border-t border-[#E9DEC4]">
      <div className="max-w-7xl mx-auto flex flex-col gap-24">
        
        {SUB_BRANDS.map((brand, idx) => {
          const isEven = idx % 2 === 0;
          return (
            <div 
              key={brand.name} 
              className={`grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center`}
            >
              {/* Image Column */}
              <div className={`lg:col-span-5 ${isEven ? 'lg:order-1' : 'lg:order-2'} flex justify-center`}>
                <div className="relative w-full max-w-md aspect-[4/3] rounded-3xl overflow-hidden border border-[#E9DEC4] shadow-md bg-white">
                  <img 
                    src={brand.imageUrl} 
                    alt={brand.name} 
                    className="w-full h-full object-cover hover:scale-103 transition-transform duration-700"
                  />
                </div>
              </div>

              {/* Text Column */}
              <div className={`lg:col-span-7 ${isEven ? 'lg:order-2' : 'lg:order-1'} flex flex-col items-center lg:items-start text-center lg:text-left gap-4`}>
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#AA6767]">
                  {brand.tagline}
                </span>
                <h2 className="text-3xl sm:text-4xl font-serif font-light text-[#B8725C] tracking-wide leading-tight">
                  {brand.name}
                </h2>
                <p className="text-sm sm:text-base text-[#5C5C5C] font-light leading-relaxed max-w-xl">
                  {brand.description}
                </p>
                <div className="mt-4">
                  {brand.link.startsWith('#/') || brand.link.startsWith('http') ? (
                    <a
                      href={brand.link}
                      className="inline-flex justify-center items-center px-6 py-2.5 bg-[#B8725C] hover:bg-[#AA6767] text-white font-medium rounded-full text-xs uppercase tracking-widest shadow transition-all duration-300 transform hover:-translate-y-0.5"
                    >
                      Explore {brand.name.split(' ').slice(1).join(' ') || 'Brand'}
                    </a>
                  ) : (
                    <a
                      href={brand.link}
                      onClick={(e) => {
                        e.preventDefault();
                        const element = document.getElementById(brand.link.replace('#', ''));
                        if (element) {
                          element.scrollIntoView({ behavior: 'smooth' });
                        }
                      }}
                      className="inline-flex justify-center items-center px-6 py-2.5 bg-[#B8725C] hover:bg-[#AA6767] text-white font-medium rounded-full text-xs uppercase tracking-widest shadow transition-all duration-300 transform hover:-translate-y-0.5"
                    >
                      Shop Collection
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })}

      </div>
    </section>
  );
}

export default SubBrands;
