import React from 'react';
import artisanStoryImg from '../../assets/artisan_story.webp';

function ArtisanStory() {
  return (
    <section id="story" className="py-20 px-4 sm:px-6 lg:px-8 bg-[#FDFBF9] relative overflow-hidden">
      
      {/* Decorative sand circle */}
      <div className="absolute top-1/2 left-0 w-[30vw] h-[30vw] rounded-full bg-[#F4ECE1]/50 blur-3xl -translate-y-1/2 -translate-x-1/4 z-0"></div>

      <div className="max-w-7xl mx-auto relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          
          {/* Left Column - Beautiful Story Illustration */}
          <div className="lg:col-span-6 flex justify-center items-center order-2 lg:order-1">
            <div className="relative w-full max-w-md sm:max-w-lg aspect-[4/3] sm:aspect-square">
              
              {/* Organic Frame Backing */}
              <div className="absolute inset-4 rounded-[2rem] sm:rounded-[2.5rem] bg-[#E9DEC4] -rotate-2 scale-[1.01] z-0"></div>
              
              {/* Main Image Frame */}
              <div className="absolute inset-4 rounded-[2rem] sm:rounded-[2.5rem] overflow-hidden border border-[#E9DEC4] shadow-xl z-10 bg-white">
                <img 
                  src={artisanStoryImg} 
                  alt="Artisan hands detail painting greeting cards" 
                  className="w-full h-full object-cover transform hover:scale-105 transition-transform duration-700"
                  loading="lazy"
                />
              </div>

              {/* Decorative signature label */}
              <div className="absolute -bottom-2 right-4 bg-white px-4 py-2 rounded-xl border border-[#E9DEC4] shadow-md z-20">
                <p className="font-serif italic text-sm text-[#B8725C]">Trisha, Founder & Artist</p>
              </div>

            </div>
          </div>

          {/* Right Column - Narrative text */}
          <div className="lg:col-span-6 order-1 lg:order-2 flex flex-col justify-center">
            <span className="text-xs font-semibold uppercase tracking-[0.25em] text-[#AA6767] mb-3">
              Our Heritage
            </span>
            <h2 className="text-3xl sm:text-4xl font-serif font-light text-[#B8725C] tracking-wide leading-tight mb-6">
              Slow Crafting Since 2013
            </h2>
            
            <div className="text-base text-[#2B201D] font-light space-y-6 leading-relaxed">
              <p>
                Triya Designs began over thirteen years ago as a humble high school passion project in Athens, Georgia. Guided by an innate curiosity for paper manipulation, jewelry crafting, and design silhouettes, Trisha embarked on a creative journey that has blossomed into a full-scale artisan design studio.
              </p>
              
              <blockquote className="border-l-4 border-[#B8725C] pl-4 italic text-[#AA6767] font-serif text-lg my-6">
                "We believe that the objects we surround ourselves with should tell a story—of careful hands, patient design, and mindful creation."
              </blockquote>

              <p>
                Every single item in our collection is either mindfully hand-crafted in our studio or digitally drafted to support fellow DIY creators. From the intricate folds of our eucalyptus origami garlands to the warm terracotta hues of our polymer clay jewelry, we blend traditional crafting warmth with contemporary aesthetic elegance.
              </p>

              <p>
                Today, our brand functions across two distinct pillars: hand-making boutique consumer goods for everyday celebrants here at **`triyadesigns.com`**, and providing premium, high-volume custom corporate logo decors and custom wedding suites over at **`business.triyadesigns.com`**.
              </p>
            </div>

            {/* Link to B2B portal */}
            <div className="mt-8">
              <a
                href="#/business"
                className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-[#B8725C] hover:text-[#AA6767] transition-colors"
              >
                Explore B2B custom logo capabilities &rarr;
              </a>
            </div>

          </div>

        </div>
      </div>
    </section>
  );
}

export default ArtisanStory;
