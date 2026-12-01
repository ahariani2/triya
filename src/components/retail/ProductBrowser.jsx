import React, { useState, useEffect } from 'react';
import { Search, ArrowUpDown, ExternalLink, X, Info } from 'lucide-react';

const GOOGLE_SHEETS_URL = 'https://script.googleusercontent.com/macros/echo?user_content_key=AehSKLhmrAUoqN5WtzIQs__HJal-zuFhX5xIfOjhzheJCbFcLeDSEYbfWk0jo2DTG-IhCPCKsO4yGvxVh1v9Qg8KhKDOHgVfzSDTqesOpjHfzGX7PHjRdbPciuuRnc12WTYELK8rYzDp1e5_RD0gRVSigaWLxjU2gsFB7SzzEh0v2EAw0o9awXgl7Jm1nTS5ZjI6ia7k4_Ll48UodE18G_DQgegHqOK1fmBYtMu_4TeF9Bh6e1LOdF0yDbOuuFMu2VOUDWUsZGj4CEky7vsdhSlYKxeHvDx9oA&lib=MBT0RtRqQxoyFZd0nPZUuS_mAJA9d-Djn';

// High-fidelity fallback items in case Google Sheets is unavailable or experiences CORS/network issues
const FALLBACK_LISTINGS = [
  {
    title: "Terracotta Clay Arch Earrings | Handcrafted Boho Jewelry",
    subtitle: "Mindfully designed lightweight polymer clay earrings featuring warm tones and brass arch frames.",
    imageUrl: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?q=80&w=600&auto=format&fit=crop",
    badge: "Best Seller",
    tags: ["Jewelry", "Boho Accent"],
    l52Sales: 180,
    etsyLink: "https://www.etsy.com/shop/TriyaDesigns",
    amazonLink: null,
    michaelsLink: null
  },
  {
    title: "Eucalyptus Leaves Origami Garland | Cozy Home Party Decor",
    subtitle: "Folded paper eucalyptus strands. Adds a soothing, organic nature touch to weddings, nurseries, or mantle displays.",
    imageUrl: "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?q=80&w=600&auto=format&fit=crop",
    badge: "Popular",
    tags: ["Origami & Garlands", "Home Decor"],
    l52Sales: 150,
    etsyLink: "https://www.etsy.com/shop/TriyaDesigns",
    amazonLink: null,
    michaelsLink: null
  },
  {
    title: "Gold-Pressed Pressed Floral Greeting Cards | Handcrafted Stationery",
    subtitle: "Pack of 5 folded elegant botanical cards with textured linen paper backgrounds and hand-foiled details.",
    imageUrl: "https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?q=80&w=600&auto=format&fit=crop",
    badge: null,
    tags: ["Stationery & Cards", "Custom Gift"],
    l52Sales: 95,
    etsyLink: "https://www.etsy.com/shop/TriyaDesigns",
    amazonLink: null,
    michaelsLink: null
  },
  {
    title: "Delicate Origami Crane Mobile | Nursery Decor",
    subtitle: "Sleek wooden frame hanging 12 miniature hand-folded paper cranes in soft, pastel gradient tones.",
    imageUrl: "https://images.unsplash.com/photo-1596436889106-be35e843f974?q=80&w=600&auto=format&fit=crop",
    badge: "Top Gift",
    tags: ["Origami & Garlands", "Home Decor"],
    l52Sales: 120,
    etsyLink: "https://www.etsy.com/shop/TriyaDesigns",
    amazonLink: null,
    michaelsLink: null
  },
  {
    title: "Boho Wildflower SVG Set | Digital Silhouette Template",
    subtitle: "Instant digital download cut-files designed specifically for Cricut, Silhouette, and laser cutters.",
    imageUrl: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=600&auto=format&fit=crop",
    badge: "Digital Choice",
    tags: ["Digital Downloads", "DIY Crafts"],
    l52Sales: 210,
    etsyLink: "https://www.etsy.com/shop/TriyaDigitalDesigns",
    amazonLink: null,
    michaelsLink: null
  },
  {
    title: "Personalized Wood Burned Coasters | Hand-Engraved",
    subtitle: "Set of 4 organic birch wood coasters engraved with floral patterns. Finished with heat-resistant sealants.",
    imageUrl: "https://images.unsplash.com/photo-1544816155-12df9643f363?q=80&w=600&auto=format&fit=crop",
    badge: "New Release",
    tags: ["Custom Gift", "Home Decor"],
    l52Sales: 45,
    etsyLink: "https://www.etsy.com/shop/TriyaDesigns",
    amazonLink: null,
    michaelsLink: null
  }
];

function ProductBrowser() {
  const [listings, setListings] = useState([]);
  const [filteredListings, setFilteredListings] = useState([]);
  const [tags, setTags] = useState(['All']);
  const [selectedTag, setSelectedTag] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('popular');
  const [selectedListing, setSelectedListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [_error, setError] = useState(null);
  const [isOffline, setIsOffline] = useState(false);
  const [visibleCount, setVisibleCount] = useState(8);

  // Fetch product listings
  useEffect(() => {
    setLoading(true);
    fetch(GOOGLE_SHEETS_URL)
      .then(response => {
        if (!response.ok) {
          throw new Error('Failed to fetch product spreadsheet data');
        }
        return response.json();
      })
      .then(data => {
        if (data && Array.isArray(data)) {
          // Process and format retrieved elements
          const processed = data.map(item => {
            let shortenedTitle = item.title;
            if (item.title && item.title.includes('|')) {
              shortenedTitle = item.title.split('|')[0].trim();
            }
            
            // Normalize tags list
            let itemTags = [];
            if (item.tags) {
              itemTags = Array.isArray(item.tags) ? item.tags : [item.tags];
            }

            return {
              ...item,
              shortenedTitle,
              tags: itemTags,
              rankingOrder: item.l52Sales ? Number(item.l52Sales) : 0
            };
          });

          setListings(processed);
          generateUniqueTags(processed);
          setError(null);
          setIsOffline(false);
        } else {
          throw new Error('Retrieved payload is not in array format');
        }
      })
      .catch(err => {
        console.warn('Google Sheets fetch failed, falling back to rich mock data. Details:', err);
        // Fall back to offline high-fidelity listings
        const processed = FALLBACK_LISTINGS.map(item => {
          let shortenedTitle = item.title;
          if (item.title && item.title.includes('|')) {
            shortenedTitle = item.title.split('|')[0].trim();
          }
          return {
            ...item,
            shortenedTitle,
            rankingOrder: item.l52Sales
          };
        });
        setListings(processed);
        generateUniqueTags(processed);
        setIsOffline(true);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  // Generate unique tags from active products list
  const generateUniqueTags = (items) => {
    const list = ['All'];
    items.forEach(item => {
      if (item.tags) {
        item.tags.forEach(tag => {
          if (tag && !list.includes(tag)) {
            list.push(tag);
          }
        });
      }
    });
    setTags(list);
  };

  // Perform dynamic filtering and sorting whenever active query, tag, or sorting parameters update
  useEffect(() => {
    let result = [...listings];

    // 1. Tag Category Filter
    if (selectedTag !== 'All') {
      result = result.filter(item => item.tags && item.tags.includes(selectedTag));
    }

    // 2. Search Box Query
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      result = result.filter(item => 
        (item.title && item.title.toLowerCase().includes(q)) ||
        (item.shortenedTitle && item.shortenedTitle.toLowerCase().includes(q)) ||
        (item.subtitle && item.subtitle.toLowerCase().includes(q))
      );
    }

    // 3. Sorting Mechanics
    if (sortBy === 'az') {
      result.sort((a, b) => a.shortenedTitle.localeCompare(b.shortenedTitle));
    } else if (sortBy === 'popular') {
      result.sort((a, b) => b.rankingOrder - a.rankingOrder);
    }

    setFilteredListings(result);
    setVisibleCount(8); // Reset pagination on category or search update
  }, [listings, selectedTag, searchQuery, sortBy]);

  return (
    <section id="browse" className="py-20 px-4 sm:px-6 lg:px-8 bg-[#FDFBF9] border-t border-[#E9DEC4]">
      <div className="max-w-7xl mx-auto">
        
        {/* Header Block */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-xs font-semibold uppercase tracking-[0.25em] text-[#AA6767]">
            Artisan Catalog
          </span>
          <h2 className="text-3xl sm:text-4xl font-serif font-light text-[#B8725C] tracking-wide mt-2">
            Explore Handcrafted Creations
          </h2>
          <p className="text-sm text-[#2B201D] font-light mt-3 leading-relaxed">
            Browse our botanical origami, elegant boho jewelry, and custom paper design libraries. Ready-to-ship products securely fulfilled via our Etsy marketplace nodes.
          </p>

          {isOffline && (
            <div className="inline-flex items-center gap-2 mt-4 px-3 py-1 rounded-full bg-[#E9DEC4]/40 border border-[#E9DEC4] text-[#2B201D] text-xs font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#B8725C] animate-ping"></span>
              Viewing Curated Showcase Mode
            </div>
          )}
        </div>

        {/* Filters & Control Panel HUD */}
        <div className="flex flex-col gap-6 bg-white p-6 rounded-2xl border border-[#E9DEC4] shadow-sm mb-10 relative z-20">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            
            {/* Live Search Input */}
            <div className="relative md:col-span-8">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#B8725C]/75" />
              <input
                type="text"
                placeholder="Search jewelry, garlands, stationery templates..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-[#FDFBF9] border border-[#E9DEC4] rounded-full text-sm text-[#2B201D] focus:outline-none focus:border-[#B8725C] transition-all placeholder-[#2B201D]/45"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="absolute right-4 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#B8725C]/75 hover:bg-[#F4ECE1]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Sorting Dropdown */}
            <div className="relative md:col-span-4 flex items-center gap-2">
              <label htmlFor="sort" className="text-xs uppercase tracking-wider text-[#AA6767] font-semibold flex-shrink-0 flex items-center gap-1">
                <ArrowUpDown className="w-3 h-3" /> Sort:
              </label>
              <select
                id="sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full bg-[#FDFBF9] border border-[#E9DEC4] text-sm text-[#2B201D] rounded-full px-4 py-3 focus:outline-none focus:border-[#B8725C] transition-all cursor-pointer font-medium"
              >
                <option value="popular">Most Popular</option>
                <option value="az">A-Z Alphabetical</option>
              </select>
            </div>

          </div>

          {/* Dynamic Tag Slider Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-color-[#B8725C] pt-2">
            {tags.map((tag) => (
              <button
                key={tag}
                onClick={() => setSelectedTag(tag)}
                className={`px-5 py-2.5 rounded-full text-xs font-semibold tracking-wide whitespace-nowrap transition-all duration-300 ${
                  selectedTag === tag
                    ? 'bg-[#B8725C] text-white border border-[#B8725C] shadow-md transform hover:-translate-y-0.5'
                    : 'bg-[#FDFBF9] text-[#2B201D] border border-[#E9DEC4] hover:bg-[#F4ECE1]'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* Listings Content Grid */}
        {loading ? (
          /* Pulse Skeleton Outlines */
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="animate-pulse bg-white border border-[#E9DEC4] rounded-2xl overflow-hidden h-[330px]">
                <div className="bg-[#F4ECE1] w-full h-[180px]"></div>
                <div className="p-4 flex flex-col gap-3">
                  <div className="h-4 bg-[#F4ECE1] rounded w-3/4"></div>
                  <div className="h-3 bg-[#F4ECE1] rounded w-5/6"></div>
                  <div className="h-3 bg-[#F4ECE1] rounded w-2/3"></div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredListings.length === 0 ? (
          /* Empty Search Fallback */
          <div className="text-center py-20 bg-white border border-[#E9DEC4] rounded-2xl max-w-lg mx-auto">
            <span className="text-4xl">🌸</span>
            <h3 className="text-lg font-serif text-[#B8725C] font-normal tracking-wide mt-4">
              No matching listings found
            </h3>
            <p className="text-xs text-[#2B201D] font-light mt-1 px-4">
              Try exploring a different tag category or double check spelling terms in your search filter.
            </p>
            <button
              onClick={() => { setSelectedTag('All'); setSearchQuery(''); }}
              className="mt-6 inline-flex items-center gap-2 px-5 py-2 bg-[#F4ECE1] border border-[#E9DEC4] text-[#B8725C] text-xs font-semibold uppercase tracking-wider rounded-full hover:bg-[#B8725C] hover:text-white transition-all duration-300"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          /* High-Fidelity Active Product Grid */
          <div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {filteredListings.slice(0, visibleCount).map((listing, index) => (
                <div
                  key={listing.title + index}
                  onClick={() => setSelectedListing(listing)}
                  className="group relative flex flex-col bg-white rounded-2xl overflow-hidden border border-[#E9DEC4] hover:shadow-xl hover:border-[#B8725C]/35 cursor-pointer transform hover:-translate-y-1 transition-all duration-300"
                >
                  {/* Photo Display */}
                  <div className="relative w-full h-[180px] bg-[#FDFBF9] overflow-hidden">
                    <img
                      src={listing.imageUrl}
                      alt={listing.shortenedTitle || listing.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                    {/* Floating Best Seller Badge */}
                    {listing.badge && (
                      <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-sm text-[#B8725C] border border-[#E9DEC4] font-semibold text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-full shadow-sm">
                        {listing.badge}
                      </div>
                    )}
                  </div>

                  {/* Details text area */}
                  <div className="p-4 flex-grow flex flex-col justify-between">
                    <div className="mb-4">
                      <h3 className="font-serif text-[#B8725C] text-sm sm:text-base font-normal tracking-wide leading-snug line-clamp-1 group-hover:text-[#AA6767] transition-colors">
                        {listing.shortenedTitle}
                      </h3>
                      <p className="text-xs text-[#2B201D] font-light mt-1.5 line-clamp-2 leading-relaxed">
                        {listing.subtitle}
                      </p>
                    </div>

                    {/* Shopping Actions HUD bar */}
                    <div className="pt-3 border-t border-[#E9DEC4]/40 flex items-center justify-between" onClick={(e) => e.stopPropagation()}>
                      <span className="text-[10px] font-semibold text-[#AA6767] uppercase tracking-wider flex items-center gap-1">
                        <Info className="w-3 h-3 text-[#B8725C]/80" /> Shop:
                      </span>
                      <div className="flex items-center gap-1.5">
                        {listing.etsyLink && (
                          <a
                            href={listing.etsyLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-7 h-7 rounded-full overflow-hidden flex items-center justify-center hover:scale-110 transition-all shadow-sm"
                            title="View on Etsy"
                          >
                            <img 
                              src="https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgMnHEM_czqumrqkrOc3rHteFx2lJxC7PF1NtA2Sj7wWa5p9KvCDwhJ_MdNl1Bcq8pTpJ2Wzk5Uu5wTSFyCs5vRD8z6ZuGQxYAinK6sROfV658qpkOMuaEqXQB6JOy8YLLyQr15qqb1F8PP3ftsNSv1Xjjx0PtZ8q2JRBwzDMTLnX1YuwP-YmapvS0dVfDb/s1600/Etsy%20Logo.png" 
                              alt="Etsy Logo" 
                              className="w-full h-full object-cover"
                            />
                          </a>
                        )}
                        {listing.amazonLink && (
                          <a
                            href={listing.amazonLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-7 h-7 rounded-full overflow-hidden flex items-center justify-center hover:scale-110 transition-all shadow-sm"
                            title="View on Amazon"
                          >
                            <img 
                              src="https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjlIR0SAB3jtUQywGjoPyNdYu8QXjHGoshQ1_DzGfA3AWGsjAgH3LZsUQ6kFsHAyuuMjD6Ua5DyW9l6l-L_bNYOR9NwzpXUhi6uU1d5ZsRC3iYv9Jn9gtLVogDADnTJaWD7USRO52Q0ZtSaMg1Z7JQJWXmn9WR-D0zYeOIKPk94kjJU5GDY9tzSg64Lj_y2/s1600/Amazon%20Logo.png" 
                              alt="Amazon Logo" 
                              className="w-full h-full object-cover"
                            />
                          </a>
                        )}
                        {listing.michaelsLink && (
                          <a
                            href={listing.michaelsLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-7 h-7 rounded-full overflow-hidden flex items-center justify-center hover:scale-110 transition-all shadow-sm"
                            title="View on Michaels"
                          >
                            <img 
                              src="https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEg__AD_hRG5KhCOV8Ii_iRDwW0vh9LH-a28a2NP1k9PVNmnF94deuclF0tsOd4BYXT1wqJR_EDh9jlmtuxFU7Z_WpkW9F93gFpzDflGu3Q0fnR4haT14P38WDMZHr6Y-Pfx0t3mkva-y6hZLvBOQGq5xX9TBkEpQhqYMQHoMtH1op1Rg11YdISVHRJQxBFY/s1600/Michaels%20Logo.png" 
                              alt="Michaels Logo" 
                              className="w-full h-full object-cover"
                            />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Show More Actions Button */}
            {filteredListings.length > visibleCount && (
              <div className="flex justify-center mt-12">
                <button
                  onClick={() => setVisibleCount(prev => prev + 8)}
                  className="inline-flex justify-center items-center gap-2 px-8 py-3.5 bg-white border border-[#E9DEC4] text-[#B8725C] hover:bg-[#B8725C] hover:text-white font-medium rounded-full shadow-sm hover:shadow-md transition-all duration-300 uppercase tracking-widest text-xs"
                >
                  Show More Creations &darr;
                </button>
              </div>
            )}
          </div>
        )
}

        {/* Product Details Lightbox Modal overlay */}
        {selectedListing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div 
              className="bg-white rounded-3xl overflow-hidden border border-[#E9DEC4] shadow-2xl max-w-3xl w-full relative animate-scale-up"
              onClick={(e) => e.stopPropagation()}
            >
              
              {/* Close Button */}
              <button
                onClick={() => setSelectedListing(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-[#FDFBF9] hover:bg-[#F4ECE1] text-[#B8725C] border border-[#E9DEC4] transition-colors z-10"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-0">
                
                {/* Modal Left Image */}
                <div className="md:col-span-6 bg-[#FDFBF9] flex items-center justify-center p-6 border-b md:border-b-0 md:border-r border-[#E9DEC4]">
                  <img
                    src={selectedListing.imageUrl}
                    alt={selectedListing.shortenedTitle || selectedListing.title}
                    className="w-full h-full max-h-[380px] object-cover rounded-2xl border border-[#E9DEC4] shadow-sm"
                  />
                </div>

                {/* Modal Right Copy text */}
                <div className="md:col-span-6 p-8 flex flex-col justify-between">
                  <div>
                    {selectedListing.badge && (
                      <span className="inline-block bg-[#F4ECE1] text-[#B8725C] border border-[#E9DEC4] text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-4">
                        {selectedListing.badge}
                      </span>
                    )}
                    <h3 className="font-serif text-[#B8725C] text-xl sm:text-2xl font-light tracking-wide leading-snug">
                      {selectedListing.title}
                    </h3>
                    
                    {/* Display tags inside lightbox */}
                    <div className="flex flex-wrap gap-1.5 mt-3 mb-6">
                      {selectedListing.tags && selectedListing.tags.map((tag) => (
                        <span key={tag} className="text-[10px] font-medium bg-[#FDFBF9] border border-[#E9DEC4] text-[#AA6767] rounded-full px-2.5 py-0.5">
                          #{tag}
                        </span>
                      ))}
                    </div>

                    <p className="text-sm text-[#2B201D] font-light leading-relaxed mb-6">
                      {selectedListing.subtitle}
                    </p>
                  </div>

                  {/* CTA Buttons in Lightbox */}
                  <div className="pt-6 border-t border-[#E9DEC4] w-full">
                    <span className="text-xs uppercase tracking-wider text-[#AA6767] font-semibold block mb-3">
                      Purchase direct and secure:
                    </span>
                    <div className="flex flex-col gap-2 w-full">
                      {selectedListing.etsyLink && (
                        <a
                          href={selectedListing.etsyLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex justify-center items-center gap-2 w-full py-3.5 bg-[#F16521] hover:bg-[#d85315] text-white font-medium text-xs uppercase tracking-widest rounded-full shadow transition-all hover:scale-[1.01]"
                        >
                          Shop this item on Etsy <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {selectedListing.amazonLink && (
                        <a
                          href={selectedListing.amazonLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex justify-center items-center gap-2 w-full py-3.5 bg-[#FF9900] hover:bg-[#e68a00] text-white font-medium text-xs uppercase tracking-widest rounded-full shadow transition-all hover:scale-[1.01]"
                        >
                          Shop this item on Amazon <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {selectedListing.michaelsLink && (
                        <a
                          href={selectedListing.michaelsLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex justify-center items-center gap-2 w-full py-3.5 bg-[#2E8B57] hover:bg-[#236b42] text-white font-medium text-xs uppercase tracking-widest rounded-full shadow transition-all hover:scale-[1.01]"
                        >
                          Shop this item on Michaels <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>

                </div>

              </div>

            </div>
          </div>
        )}

      </div>
    </section>
  );
}

export default ProductBrowser;
