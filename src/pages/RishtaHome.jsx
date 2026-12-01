import React, { useState } from 'react';
import { Sparkles, Calendar, Heart, X, ShoppingBag } from 'lucide-react';
import RetailNavbar from '../components/retail/RetailNavbar';
import RetailFooter from '../components/retail/RetailFooter';

const CULTURAL_ITEMS = [
  {
    title: "Saffron Marigold Crepe Garland | Indian Wedding Backdrop",
    subtitle: "Vibrant hand-folded marigold flower garlands, ideal for Haldi, Mehendi, or festive home entries. Reusable & washable.",
    price: "$28.00",
    imageUrl: "https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?q=80&w=600&auto=format&fit=crop",
    badge: "Festive Pick",
    l52Sales: 220,
    tags: ["Garlands", "Wedding"]
  },
  {
    title: "Eco-Friendly Rakhi Gift Set | Sandalwood & Thread",
    subtitle: "A pair of beautifully hand-braided sandalwood bead Rakhis accompanied by organic Roli-Chawal glass vials and a sweet greeting card.",
    price: "$18.50",
    imageUrl: "https://images.unsplash.com/photo-1596436889106-be35e843f974?q=80&w=600&auto=format&fit=crop",
    badge: "Raksha Bandhan",
    l52Sales: 310,
    tags: ["Gifts", "Rakhis"]
  },
  {
    title: "Gold-Pressed Shagun Envelopes | Royal Cash Holders",
    subtitle: "Set of 10 cardstock shagun cash gift envelopes printed with traditional botanical mandala details in gold foil.",
    price: "$15.00",
    imageUrl: "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?q=80&w=600&auto=format&fit=crop",
    badge: "Top Seller",
    l52Sales: 195,
    tags: ["Stationery", "Wedding"]
  },
  {
    title: "Saffron Mango Leaf Toran | Traditional Door Valance",
    subtitle: "Classic entryway hanging Toran using folded paper mango leaves and orange marigold blossoms. Brings prosperity & warmth.",
    price: "$32.00",
    imageUrl: "https://images.unsplash.com/photo-1544816155-12df9643f363?q=80&w=600&auto=format&fit=crop",
    badge: "Housewarming",
    l52Sales: 85,
    tags: ["Torans", "Home Decor"]
  }
];

function RishtaHome() {
  const [selectedItem, setSelectedItem] = useState(null);

  return (
    <div className="flex flex-col min-h-screen bg-[#FFFDF9]">
      <RetailNavbar />

      <main className="flex-grow pt-36 pb-16">
        
        {/* Cultural Marigold Saffron Hero */}
        <section className="relative py-16 bg-[#FDFBF9] overflow-hidden border-b border-[#E9DEC4]">
          {/* Vibrant Marigold and Crimson splashes */}
          <div className="absolute top-0 right-0 w-[40vw] h-[40vw] rounded-full bg-[#F5A962]/20 blur-3xl z-0"></div>
          <div className="absolute bottom-0 left-0 w-[30vw] h-[30vw] rounded-full bg-[#B8725C]/15 blur-3xl z-0"></div>
          
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#F5A962]/10 border border-[#F5A962]/30 text-[#B8725C] text-xs font-semibold uppercase tracking-wider mb-4">
              <Sparkles className="w-3.5 h-3.5 text-[#F5A962]" /> Rishta & Festive Collections
            </span>
            <h1 className="text-4xl sm:text-5xl font-serif font-light text-[#B8725C] tracking-wide mt-2 max-w-3xl mx-auto leading-tight">
              Earthy, celebratory decor for <span className="font-normal italic text-[#AA6767]">traditional milestones</span> & warm gatherings.
            </h1>
            <p className="text-base text-[#2B201D] font-light max-w-xl mx-auto mt-4 leading-relaxed">
              Explore custom marigold origami backdrops, luxury gold-foiled cash shagun envelopes, and premium organic Rakhi sets designed in Athens, Georgia.
            </p>
          </div>
        </section>

        {/* Catalog Showcase */}
        <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10">
          <div className="text-center max-w-xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-serif font-light text-[#B8725C] tracking-wide">
              Festive Creations & Gifts
            </h2>
            <p className="text-xs text-[#2B201D] font-light mt-2 leading-relaxed">
              Elevate your traditional setups and weddings with artisan designs.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {CULTURAL_ITEMS.map((item, idx) => (
              <div 
                key={idx}
                onClick={() => setSelectedItem(item)}
                className="group cursor-pointer bg-white border border-[#E9DEC4] hover:shadow-xl rounded-2xl overflow-hidden transform hover:-translate-y-1 transition-all duration-300"
              >
                <div className="h-[200px] w-full overflow-hidden bg-[#FDFBF9] relative">
                  <img 
                    src={item.imageUrl} 
                    alt={item.title} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-all duration-500"
                  />
                  {item.badge && (
                    <span className="absolute top-3 left-3 bg-[#B8725C] text-white text-[9px] uppercase tracking-widest px-2.5 py-1 rounded-full font-semibold">
                      {item.badge}
                    </span>
                  )}
                </div>
                <div className="p-5 flex flex-col justify-between">
                  <div>
                    <h3 className="font-serif text-[#B8725C] font-normal text-base group-hover:text-[#AA6767] transition-colors leading-snug line-clamp-1">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#2B201D] font-light mt-1.5 line-clamp-2 leading-relaxed">
                      {item.subtitle}
                    </p>
                  </div>
                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#E9DEC4]/40">
                    <span className="font-serif text-sm font-semibold text-[#B8725C]">{item.price}</span>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-[#AA6767] group-hover:underline">
                      Quick View &rarr;
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Inquire Custom Rishta Section */}
        <section className="py-16 bg-[#FDFBF9] border-t border-b border-[#E9DEC4] px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#AA6767]">Custom Haldi & Shaadi Decor</span>
            <h2 className="text-2xl sm:text-3xl font-serif font-light text-[#B8725C] tracking-wide mt-2">
              Looking for Bulk Custom Garlands?
            </h2>
            <p className="text-sm text-[#2B201D] font-light mt-3 leading-relaxed">
              We design bespoke backdrop installations, saffron origami suites, and wholesale gifting crates tailored precisely to your bridal themes. Let's create magic!
            </p>
            <a 
              href="mailto:trisha@triyadesigns.com?subject=Custom Rishta Gifting Inquiry"
              className="inline-flex justify-center items-center gap-2 mt-8 px-8 py-3.5 bg-[#B8725C] hover:bg-[#AA6767] text-white font-medium rounded-full shadow transition-all hover:scale-[1.01] text-xs uppercase tracking-widest"
            >
              Inquire Cultural Commissions
            </a>
          </div>
        </section>

        {/* Modal Lightbox Details */}
        {selectedItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedItem(null)}>
            <div 
              className="bg-white rounded-3xl overflow-hidden border border-[#E9DEC4] shadow-2xl max-w-2xl w-full relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button 
                onClick={() => setSelectedItem(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-[#FDFBF9] hover:bg-[#F4ECE1] text-[#B8725C] border border-[#E9DEC4] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="grid grid-cols-1 md:grid-cols-2">
                <div className="h-[250px] md:h-full overflow-hidden bg-[#FDFBF9]">
                  <img src={selectedItem.imageUrl} alt={selectedItem.title} className="w-full h-full object-cover" />
                </div>
                <div className="p-8 flex flex-col justify-between">
                  <div>
                    {selectedItem.badge && (
                      <span className="inline-block bg-[#F5A962]/10 border border-[#F5A962]/35 text-[#B8725C] font-semibold text-[9px] uppercase tracking-widest px-2.5 py-1 rounded-full mb-3">
                        {selectedItem.badge}
                      </span>
                    )}
                    <h3 className="font-serif text-lg sm:text-xl text-[#B8725C] font-light leading-snug">
                      {selectedItem.title}
                    </h3>
                    <p className="text-xs text-[#2B201D] font-light mt-3 leading-relaxed">
                      {selectedItem.subtitle}
                    </p>
                  </div>
                  <div className="pt-6 border-t border-[#E9DEC4] mt-6 flex items-center justify-between">
                    <span className="font-serif text-lg font-bold text-[#B8725C]">{selectedItem.price}</span>
                    <a 
                      href="https://www.etsy.com/shop/TriyaDesigns" 
                      target="_blank" 
                      rel="noreferrer"
                      className="px-5 py-2.5 bg-[#F16521] hover:bg-[#d85315] text-white font-medium text-[10px] uppercase tracking-widest rounded-full shadow transition-all"
                    >
                      Shop on Etsy
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>

      <RetailFooter />
    </div>
  );
}

export default RishtaHome;
