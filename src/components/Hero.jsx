import React from 'react';

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-triya-peach pt-16 pb-20 md:py-28">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-16 items-center">
          
          {/* Text Content */}
          <div className="md:col-span-6 text-left flex flex-col justify-center">
            <span className="font-lato text-xs md:text-sm font-black tracking-[0.3em] text-triya-coral mb-4 uppercase">
              TRIYA DESIGNS
            </span>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl text-[#2B201D] leading-[1.15] mb-6 font-light">
              Your Logo,<br />
              <span className="text-triya-coral font-normal">Brought to Life</span>
            </h1>
            <p className="font-sans text-base md:text-lg text-[#2B201D]/80 leading-relaxed mb-8 max-w-xl">
              Premium custom confetti, professional decals, and iron-on transfers for brands. 
              Scale up your packaging, corporate event, or conference decor with Triya Designs Business.
            </p>
            <div>
              <a 
                href="#contact" 
                className="inline-block text-center bg-triya-coral hover:bg-triya-coral/90 text-white font-lato text-sm font-extrabold tracking-widest px-10 py-5 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-103"
              >
                Contact Us to Order!
              </a>
            </div>
          </div>
 
          {/* Visual Showcase */}
          <div className="md:col-span-6 w-full flex justify-center">
            <div className="relative w-full max-w-lg md:max-w-none">
              {/* Main Image */}
              <div className="relative overflow-hidden rounded-organic-3xl shadow-[0_30px_60px_rgba(43,32,29,0.12),_0_8px_20px_rgba(184,114,92,0.08)] aspect-[2128/1947] border border-triya-apricot/20">
                <img 
                  src="https://business.triyadesigns.com/assets/images/image01.jpg" 
                  alt="Custom brand logo confetti presentation" 
                  className="w-full h-full object-cover transform hover:scale-102 transition-transform duration-500"
                  loading="eager"
                />
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
