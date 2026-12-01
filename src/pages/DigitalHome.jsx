import React, { useState } from 'react';
import { Download, Search, Sparkles, CheckCircle2, ChevronRight } from 'lucide-react';
import RetailNavbar from '../components/retail/RetailNavbar';
import RetailFooter from '../components/retail/RetailFooter';
import { trackEvent, trackClick } from '../utils/analytics';

const DIGITAL_SVG_ITEMS = [
  {
    title: "Minimalist Monstera Leaf SVG | Cut-File Bundle",
    subtitle: "High-resolution clean silhouette vector ideal for Cricut, Silhouette, laser engraving, and wall art stickers.",
    format: "SVG / PNG / DXF / EPS",
    imageUrl: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=600&auto=format&fit=crop",
    badge: "Trending SVG",
    filename: "monstera_leaf_cutfile.zip"
  },
  {
    title: "Boho Wildflower Botanical Trio SVG | Silhouette Cut",
    subtitle: "Pack of three delicate, modern hand-drawn wildflower branches perfect for wedding vinyl cuts or linen prints.",
    format: "SVG / PNG / DXF",
    imageUrl: "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?q=80&w=600&auto=format&fit=crop",
    badge: "Staff Pick",
    filename: "boho_wildflowers_trio.zip"
  },
  {
    title: "Botanical Floral Alphabet Bundle | Serif Monogram Letters",
    subtitle: "Complete A-Z editorial letters entwined with hand-pressed floral vectors. Elegant for bridal invitations or initials.",
    format: "SVG / PNG",
    imageUrl: "https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?q=80&w=600&auto=format&fit=crop",
    badge: "Premium Design",
    filename: "floral_alphabet_bundle.zip"
  },
  {
    title: "Cozy Eucalyptus Garland Vector | Printable Silhouette",
    subtitle: "Beautiful continuous leaf-garland vector bundle designed for DIY cardmaking and scrapbook stamp outlines.",
    format: "SVG / EPS",
    imageUrl: "https://images.unsplash.com/photo-1544816155-12df9643f363?q=80&w=600&auto=format&fit=crop",
    badge: "Free Sample Included",
    filename: "eucalyptus_garland_printable.zip"
  }
];

function DigitalHome() {
  const [downloadingFile, setDownloadingFile] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const handleDownload = (filename) => {
    const matchedItem = DIGITAL_SVG_ITEMS.find(item => item.filename === filename);
    trackEvent('download_item', {
      file_name: filename,
      item_name: matchedItem ? matchedItem.title : filename,
      file_format: matchedItem ? matchedItem.format : 'Unknown'
    });

    setDownloadingFile(filename);
    setTimeout(() => {
      setDownloadingFile(null);
    }, 4000);
  };

  const filteredItems = DIGITAL_SVG_ITEMS.filter(item => 
    item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.subtitle.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col min-h-screen bg-[#FAFAF7]">
      <RetailNavbar />

      {/* Floating Download Notification */}
      {downloadingFile && (
        <div className="fixed top-32 left-1/2 -translate-x-1/2 z-50 w-full max-w-sm px-4 animate-bounce">
          <div className="bg-[#98A895] border border-[#7F8D76] text-white p-4 rounded-2xl shadow-xl flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider">Download Initiated! 🎨</p>
              <p className="text-[10px] opacity-90 mt-0.5">Fetching: {downloadingFile}</p>
              <p className="text-[10px] italic mt-1 text-[#F4ECE1]">Thank you for crafting with Triya designs!</p>
            </div>
          </div>
        </div>
      )}

      <main className="flex-grow pt-36 pb-16">
        
        {/* Editorial SVG Studio Hero */}
        <section className="relative py-16 bg-[#FDFBF9] overflow-hidden border-b border-[#E9DEC4]">
          <div className="absolute top-0 right-0 w-[45vw] h-[45vw] rounded-full bg-[#E9DEC4]/20 blur-3xl z-0"></div>
          
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#98A895]/10 border border-[#98A895]/20 text-[#7F8D76] text-xs font-semibold uppercase tracking-wider mb-4">
              💻 Triya Digital SVG Studio
            </span>
            <h1 className="text-4xl sm:text-5xl font-serif font-light text-[#B8725C] tracking-wide mt-2 max-w-2xl mx-auto leading-tight">
              Instant cut-files for <span className="font-normal italic text-[#AA6767]">Cricut, Silhouette</span> & DIY creators.
            </h1>
            <p className="text-sm text-[#2B201D] font-light max-w-lg mx-auto mt-4 leading-relaxed">
              Explore clean, professional digital vectors designed precisely for home crafting, vinyl heat transfers, stencils, and wood burn templates.
            </p>
          </div>
        </section>

        {/* Search & Grid Container */}
        <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          
          {/* Search HUD */}
          <div className="max-w-md mx-auto mb-12 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#B8725C]" />
            <input
              type="text"
              placeholder="Search SVG files (monstera, wildflower, alphabet)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-white border border-[#E9DEC4] rounded-full text-xs text-[#2B201D] focus:outline-none focus:border-[#B8725C] transition-all"
            />
          </div>

          {filteredItems.length === 0 ? (
            <div className="text-center py-16 bg-white border border-[#E9DEC4] rounded-2xl max-w-md mx-auto">
              <span className="text-3xl">💻</span>
              <h3 className="text-base font-serif text-[#B8725C] mt-3 font-normal tracking-wide">No digital files match</h3>
              <button onClick={() => setSearchQuery('')} className="mt-4 px-4 py-2 bg-[#F4ECE1] text-[#B8725C] text-xs font-semibold uppercase tracking-widest rounded-full">
                Clear search
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredItems.map((item, idx) => (
                <div 
                  key={idx}
                  className="group bg-white border border-[#E9DEC4] hover:shadow-lg rounded-2xl overflow-hidden transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    <div className="h-[185px] w-full overflow-hidden bg-[#FDFBF9] relative border-b border-[#E9DEC4]/40">
                      <img 
                        src={item.imageUrl} 
                        alt={item.title} 
                        className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-500"
                      />
                      <span className="absolute top-3 left-3 bg-[#98A895] text-white text-[9px] uppercase tracking-widest px-2.5 py-1 rounded-full font-semibold">
                        {item.badge}
                      </span>
                    </div>
                    <div className="p-5">
                      <span className="text-[10px] font-semibold text-[#AA6767] uppercase tracking-wider block mb-1">
                        Format: {item.format}
                      </span>
                      <h3 className="font-serif text-[#B8725C] font-normal text-sm sm:text-base leading-snug line-clamp-1">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#2B201D] font-light mt-1.5 line-clamp-2 leading-relaxed">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  
                  <div className="p-5 pt-0 border-t border-[#E9DEC4]/20 mt-4">
                    <button
                      onClick={() => handleDownload(item.filename)}
                      className="inline-flex justify-center items-center gap-2 w-full py-2.5 bg-[#98A895] hover:bg-[#7F8D76] text-white font-medium text-[10px] uppercase tracking-widest rounded-full shadow transition-all"
                    >
                      <Download className="w-3.5 h-3.5" /> Download SVG Files
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

        </section>

        {/* Digital Custom Orders */}
        <section className="py-16 bg-[#FDFBF9] border-t border-b border-[#E9DEC4] px-4 sm:px-6 lg:px-8 text-center max-w-3xl mx-auto rounded-3xl my-8">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#AA6767]">Bespoke Monograms & Silhouettes</span>
          <h2 className="text-2xl font-serif font-light text-[#B8725C] mt-2">Need a Custom SVG Drafted?</h2>
          <p className="text-xs text-[#2B201D] font-light mt-2 max-w-lg mx-auto leading-relaxed">
            If you need a custom corporate logo converted into high-precision vectors, or a bespoke wedding monogram bundle designed for your signage, our team takes custom commissions directly!
          </p>
          <a
            href="mailto:trisha@triyadesigns.com?subject=Custom Vector Silhouette Inquiry"
            onClick={() => trackClick('request_custom_silhouette', 'custom_orders')}
            className="inline-flex justify-center items-center gap-2 mt-6 px-6 py-3 bg-[#B8725C] hover:bg-[#AA6767] text-white font-medium rounded-full shadow transition-all hover:scale-[1.01] text-xs uppercase tracking-widest"
          >
            Request Custom Silhouette &rarr;
          </a>
        </section>

      </main>

      <RetailFooter />
    </div>
  );
}

export default DigitalHome;
