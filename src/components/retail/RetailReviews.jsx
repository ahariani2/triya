import React from 'react';

const RETAIL_REVIEWS = [
  {
    text: "The eucalyptus origami garland is absolutely gorgeous! It added the perfect earthy elegance to my wedding backdrop and now hangs beautifully in our nursery. The folding is incredibly precise.",
    author: "Sarah M. — Verified Etsy Buyer"
  },
  {
    text: "These polymer clay arch earrings are so lightweight, and the Terracotta shade is gorgeous. I get compliments every single time I wear them! The brass highlights feel very high-end.",
    author: "Elena R. — Verified Etsy Buyer"
  },
  {
    text: "Used the digital wildflower SVG cut files on my Cricut to make custom party banners. The nodes were incredibly clean, grouped perfectly, and scaled up beautifully without any jagged lines.",
    author: "Jessica K. — Digital DIY Buyer"
  },
  {
    text: "Absolutely top-tier artisan craftsmanship. The hand-pressed botanical greeting cards have a lovely textured linen weight, and the gold-foil floral outlines look like a high-end art piece.",
    author: "Marcus T. — Gift Shopper"
  }
];

function RetailReviews() {
  return (
    <section id="reviews" className="py-20 bg-[#F4ECE1]/40 border-t border-b border-[#E9DEC4] overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header Block */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-xs font-semibold uppercase tracking-[0.25em] text-[#AA6767]">
            Client Praise
          </span>
          <h2 className="text-3xl sm:text-4xl font-serif font-light text-[#B8725C] tracking-wide mt-2">
            Loved by Creative Spirits
          </h2>
          <p className="text-sm text-[#2B201D] font-light mt-3 leading-relaxed">
            Here's what our wonderful community has to say about their handcrafted treasures and digital craft files.
          </p>
        </div>

        {/* Horizontal Snapping Review Slider */}
        <div className="review-viewport -mx-4 sm:-mx-6 lg:-mx-8">
          {RETAIL_REVIEWS.map((review, i) => (
            <div key={i} className="review-card">
              <div className="flex items-center gap-1.5 mb-6">
                {[1, 2, 3, 4, 5].map((s) => (
                  <span key={s} className="text-lg text-[#B8725C]">★</span>
                ))}
              </div>
              <p className="review-text">
                "{review.text}"
              </p>
              <p className="review-author">
                {review.author}
              </p>
            </div>
          ))}
        </div>

        {/* Swipe Hint */}
        <div className="flex justify-center items-center gap-2 mt-4 text-[#AA6767]/75 text-xs font-medium">
          <span>&larr; Swipe or Scroll to Read More &rarr;</span>
        </div>

      </div>
    </section>
  );
}

export default RetailReviews;
