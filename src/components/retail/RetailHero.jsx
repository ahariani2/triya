import React from 'react';
import retailHeroImg from '../../assets/retail_hero.png';

function RetailHero() {
  return (
    <section className="relative min-h-screen flex items-center justify-center pt-28 pb-16 bg-[#FDFBF9] overflow-hidden">
      {/* Background Aesthetic Splashes */}
      <div className="absolute top-0 right-0 w-[45vw] h-[45vw] rounded-full bg-[#F4ECE1] opacity-60 blur-3xl -translate-y-1/3 translate-x-1/4 z-0"></div>
      <div className="absolute bottom-0 left-0 w-[35vw] h-[35vw] rounded-full bg-[#E9DEC4] opacity-20 blur-3xl translate-y-1/4 -translate-x-1/4 z-0"></div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          
          {/* Left Text Column */}
          <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F4ECE1] border border-[#E9DEC4] text-[#B8725C] text-xs font-semibold uppercase tracking-wider mb-6">
              ✨ Over 13 Years of Artisan Handcrafts
            </span>
            
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-light text-[#B8725C] tracking-wide leading-[1.1] mb-6">
              Handmade treasures, <br />
              <span className="font-normal italic text-[#AA6767]">crafted for life's</span> <br />
              beautiful moments.
            </h1>
            
            <p className="text-lg text-[#2B201D] font-light max-w-lg mb-8 leading-relaxed">
              Discover unique artisan jewelry, hand-folded origami garlands, gold-foiled stationery, and instant digital design templates—all mindfully crafted by Trisha in Athens, Georgia.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
              <a
                href="#shop"
                onClick={(e) => {
                  e.preventDefault();
                  const element = document.getElementById('shop');
                  if (element) {
                    element.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
                className="inline-flex justify-center items-center px-8 py-3.5 bg-[#B8725C] hover:bg-[#AA6767] text-white font-medium rounded-full shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5 text-sm uppercase tracking-wider"
              >
                Explore Collection
              </a>
              <a
                href="#/business"
                className="inline-flex justify-center items-center px-8 py-3.5 border border-[#B8725C] hover:bg-[#FDFBF9] text-[#B8725C] font-medium rounded-full transition-all duration-300 text-sm uppercase tracking-wider"
              >
                Custom Confetti & B2B
              </a>
            </div>
            
            {/* Quick Stats Grid */}
            <div className="grid grid-cols-3 gap-6 sm:gap-8 mt-12 pt-8 border-t border-[#E9DEC4] w-full max-w-md">
              <div>
                <p className="text-2xl font-serif font-bold text-[#B8725C]">13+</p>
                <p className="text-xs uppercase tracking-wider text-[#AA6767] mt-1 font-medium">Years Active</p>
              </div>
              <div>
                <p className="text-2xl font-serif font-bold text-[#B8725C]">5★</p>
                <p className="text-xs uppercase tracking-wider text-[#AA6767] mt-1 font-medium">Etsy Rating</p>
              </div>
              <div>
                <p className="text-2xl font-serif font-bold text-[#B8725C]">10k+</p>
                <p className="text-xs uppercase tracking-wider text-[#AA6767] mt-1 font-medium">Happy Buyers</p>
              </div>
            </div>
          </div>
          
          {/* Right Imagery Column */}
          <div className="lg:col-span-6 flex justify-center items-center">
            <div className="relative w-full max-w-md sm:max-w-lg aspect-square">
              {/* Organic Frame Backings */}
              <div className="absolute inset-4 rounded-[2rem] sm:rounded-[3rem] bg-[#E9DEC4] rotate-3 scale-[1.02] z-0"></div>
              <div className="absolute inset-4 rounded-[2rem] sm:rounded-[3rem] bg-[#F4ECE1] -rotate-3 scale-[1.02] z-0"></div>
              
              {/* Main Photo Frame */}
              <div className="absolute inset-4 rounded-[2rem] sm:rounded-[3rem] overflow-hidden border border-[#E9DEC4] shadow-2xl z-10 bg-white">
                <img 
                  src={retailHeroImg} 
                  alt="Aesthetic artisan jewelry and papercraft details" 
                  className="w-full h-full object-cover transform hover:scale-105 transition-transform duration-700"
                />
              </div>

              {/* Float badge sticker */}
              <div className="absolute -bottom-2 -left-2 sm:bottom-4 sm:left-4 bg-white p-3 rounded-2xl border border-[#E9DEC4] shadow-lg flex items-center gap-3 z-20 animate-bounce" style={{ animationDuration: '4s' }}>
                <div className="w-10 h-10 rounded-full bg-[#F4ECE1] flex items-center justify-center text-xl text-[#B8725C]">
                  🎨
                </div>
                <div>
                  <p className="text-xs font-bold text-[#2B201D] uppercase tracking-wider">100% Original</p>
                  <p className="text-[10px] text-[#AA6767]">Handmade Slow Craft</p>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}

export default RetailHero;
