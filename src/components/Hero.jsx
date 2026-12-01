import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import carousel0 from '../assets/carousel_0.webp';
import carousel2 from '../assets/carousel_2.webp';
import carousel3 from '../assets/carousel_3.webp';
import carousel4 from '../assets/carousel_4.webp';
import carousel6 from '../assets/carousel_6.webp';
import carousel7 from '../assets/carousel_7.webp';
import carousel8 from '../assets/carousel_8.webp';
import carousel10 from '../assets/carousel_10.webp';

const IMAGES = [
  { src: carousel0, alt: "Intricate custom glitter logo cardstock confetti showcase" },
  { src: carousel2, alt: "Premium brand packaging custom circular printed confetti" },
  { src: carousel3, alt: "Curated vibrant colored logo confetti event setup" },
  { src: carousel4, alt: "Elegant custom shaped circular brand confetti" },
  { src: carousel6, alt: "Custom logo confetti corporate dinner table styling" },
  { src: carousel7, alt: "Close up brand logo detail cardstock confetti" },
  { src: carousel8, alt: "Glitter silver silhouette logo confetti close-up" },
  { src: carousel10, alt: "Die-cut silhouette cardstock custom confetti branding" }
];

export default function Hero() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loadedSlides, setLoadedSlides] = useState([0]); // start with slide 0 loaded
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    setLoadedSlides(prev => {
      const nextIndex = (currentIndex + 1) % IMAGES.length;
      const hasCurrent = prev.includes(currentIndex);
      const hasNext = prev.includes(nextIndex);
      
      if (hasCurrent && hasNext) return prev;
      
      const newLoaded = [...prev];
      if (!hasCurrent) newLoaded.push(currentIndex);
      if (!hasNext) newLoaded.push(nextIndex);
      return newLoaded;
    });
  }, [currentIndex]);
  const [touchStart, setTouchStart] = useState(0);
  const [touchEnd, setTouchEnd] = useState(0);
  const timerRef = useRef(null);

  const startTimer = () => {
    stopTimer();
    timerRef.current = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % IMAGES.length);
    }, 5500); // Cycle every 5.5 seconds
  };

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
  };

  useEffect(() => {
    if (!isHovered) {
      startTimer();
    } else {
      stopTimer();
    }
    return () => stopTimer();
  }, [isHovered]);

  const handlePrev = (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    setCurrentIndex((prev) => (prev - 1 + IMAGES.length) % IMAGES.length);
  };

  const handleNext = (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    setCurrentIndex((prev) => (prev + 1) % IMAGES.length);
  };

  // Touch Swipe Handlers for Mobile Gesture Support
  const handleTouchStart = (e) => {
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > 50;  // Swiped left (show next image)
    const isRightSwipe = distance < -50; // Swiped right (show prev image)

    if (isLeftSwipe) {
      handleNext();
    } else if (isRightSwipe) {
      handlePrev();
    }

    // Reset touch variables
    setTouchStart(0);
    setTouchEnd(0);
  };

  return (
    <section className="relative overflow-hidden bg-triya-peach pt-28 pb-20 md:pt-36 md:pb-28">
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
                onClick={(e) => {
                  e.preventDefault();
                  const element = document.getElementById('contact');
                  if (element) {
                    element.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
                className="inline-block text-center bg-triya-coral hover:bg-triya-coral/90 text-white font-lato text-sm font-extrabold tracking-widest px-10 py-5 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-103"
              >
                Get a Quote!
              </a>
            </div>
          </div>
 
          {/* Visual Showcase (Stateful Fading Carousel) */}
          <div className="md:col-span-6 w-full flex justify-center relative">
            <div className="relative w-full max-w-lg md:max-w-none">
              
              {/* Organic Frame Backings */}
              <div className="absolute inset-4 rounded-organic-3xl bg-triya-apricot/20 rotate-3 scale-[1.02] z-0"></div>
              <div className="absolute inset-4 rounded-organic-3xl bg-triya-peach/40 -rotate-3 scale-[1.02] z-0"></div>

              {/* Slider Main Viewport */}
              <div 
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                className="relative overflow-hidden rounded-organic-3xl shadow-[0_30px_60px_rgba(43,32,29,0.12),_0_8px_20px_rgba(184,114,92,0.08)] aspect-[2128/1947] border border-triya-apricot/20 bg-white group z-10 w-full"
              >
                {/* Images Layer (Horizontal Sliding Row Container) */}
                <div className="w-full h-full relative overflow-hidden">
                  <div 
                    className="flex w-full h-full transition-transform duration-700 ease-out"
                    style={{ transform: `translateX(-${currentIndex * 100}%)` }}
                  >
                    {IMAGES.map((img, idx) => {
                      const isActive = idx === currentIndex;
                      const isLoaded = loadedSlides.includes(idx);
                      return (
                        <div
                          key={idx}
                          className="w-full h-full flex-shrink-0 overflow-hidden relative bg-[#FDFBF9]"
                        >
                          {isLoaded ? (
                            <img 
                              src={img.src} 
                              alt={img.alt} 
                              className={`w-full h-full object-cover transform transition-transform duration-[6000ms] ease-out ${
                                isActive ? 'scale-105' : 'scale-100'
                              }`}
                              loading={idx === 0 ? "eager" : "lazy"}
                            />
                          ) : (
                            <div className="w-full h-full bg-[#FDFBF9] animate-pulse" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Subtle Hover Navigation Arrows */}
                <button
                  onClick={handlePrev}
                  className="absolute left-4 top-1/2 transform -translate-y-1/2 z-20 bg-white/70 hover:bg-white text-triya-espresso w-10 h-10 rounded-full border border-triya-apricot/30 shadow-md flex items-center justify-center transition-all duration-300 focus:outline-none opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0"
                  aria-label="Previous slide"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                
                <button
                  onClick={handleNext}
                  className="absolute right-4 top-1/2 transform -translate-y-1/2 z-20 bg-white/70 hover:bg-white text-triya-espresso w-10 h-10 rounded-full border border-triya-apricot/30 shadow-md flex items-center justify-center transition-all duration-300 focus:outline-none opacity-0 group-hover:opacity-100 translate-x-2 group-hover:translate-x-0"
                  aria-label="Next slide"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>

                {/* Micro pagination pill dots */}
                <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-2 z-20 transition-all duration-300">
                  {IMAGES.map((_, idx) => {
                    const isActive = idx === currentIndex;
                    return (
                      <button
                        key={idx}
                        onClick={() => setCurrentIndex(idx)}
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          isActive 
                            ? 'w-6 bg-triya-coral shadow-sm' 
                            : 'w-1.5 bg-white/60 hover:bg-white'
                        }`}
                        aria-label={`Go to slide ${idx + 1}`}
                      />
                    );
                  })}
                </div>

              </div>

            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
