import React, { useState, useEffect } from 'react';
import { Menu, X, ShoppingBag } from 'lucide-react';
import logoImg from '../../assets/logo.svg';

function RetailNavbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScrollListener = () => {
      if (window.scrollY > 20) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScrollListener);
    return () => window.removeEventListener('scroll', handleScrollListener);
  }, []);

  const handleScroll = (e, id) => {
    e.preventDefault();
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
    setIsOpen(false); // Close mobile menu if open
  };

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
      isScrolled ? 'glass-nav py-1.5' : 'bg-transparent py-2.5'
    }`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-18">
          {/* Logo Brand Brand */}
          <div className="flex-shrink-0">
            <a 
              href="#" 
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center"
            >
              <img 
                src={logoImg} 
                alt="Triya Designs brand logo" 
                className="h-[44px] md:h-[50px] w-auto transform hover:scale-102 transition-transform duration-300"
              />
            </a>
          </div>

          {/* Desktop Nav Items */}
          <div className="hidden md:flex items-center gap-8">
            <a 
              href="#shop" 
              onClick={(e) => handleScroll(e, 'shop')}
              className="text-sm font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors duration-300"
            >
              Shop Collection
            </a>
            <a 
              href="#story" 
              onClick={(e) => handleScroll(e, 'story')}
              className="text-sm font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors duration-300"
            >
              Our Story
            </a>
            <a 
              href="#reviews" 
              onClick={(e) => handleScroll(e, 'reviews')}
              className="text-sm font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors duration-300"
            >
              Reviews
            </a>
            <a 
              href="#inquire" 
              onClick={(e) => handleScroll(e, 'inquire')}
              className="text-sm font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors duration-300"
            >
              Custom Inquiries
            </a>
          </div>

          {/* Cross-Link CTA (pointing to B2B confetti portal) */}
          <div className="hidden md:flex items-center gap-4">
            <a 
              href="#/business" 
              className="inline-flex items-center gap-2 px-4 py-2 border border-[#B8725C] text-[#B8725C] text-xs font-semibold uppercase tracking-wider rounded-full hover:bg-[#B8725C] hover:text-white transition-all duration-300"
            >
              Custom Confetti & B2B
            </a>
          </div>

          {/* Mobile menu button */}
          <div className="flex md:hidden">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="inline-flex items-center justify-center p-2 rounded-full text-[#B8725C] hover:bg-[#F4ECE1] focus:outline-none transition-colors duration-300"
              aria-expanded="false"
            >
              <span className="sr-only">Open main menu</span>
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Overlay */}
      <div className={`md:hidden overflow-hidden transition-all duration-300 ${isOpen ? 'max-h-80 opacity-100 mt-2 border-b border-[#E9DEC4] bg-[#FDFBF9] px-4 pb-4' : 'max-h-0 opacity-0'}`}>
        <div className="flex flex-col gap-4 pt-2">
          <a
            href="#shop"
            onClick={(e) => handleScroll(e, 'shop')}
            className="text-base font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors py-1"
          >
            Shop Collection
          </a>
          <a
            href="#story"
            onClick={(e) => handleScroll(e, 'story')}
            className="text-base font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors py-1"
          >
            Our Story
          </a>
          <a
            href="#reviews"
            onClick={(e) => handleScroll(e, 'reviews')}
            className="text-base font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors py-1"
          >
            Reviews
          </a>
          <a
            href="#inquire"
            onClick={(e) => handleScroll(e, 'inquire')}
            className="text-base font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors py-1"
          >
            Custom Inquiries
          </a>
          <a
            href="#/business"
            onClick={() => setIsOpen(false)}
            className="inline-flex justify-center items-center gap-2 px-5 py-2.5 bg-[#B8725C] text-white text-xs font-semibold uppercase tracking-wider rounded-full hover:bg-[#AA6767] transition-all duration-300 w-full mt-2"
          >
            Custom Confetti & B2B
          </a>
        </div>
      </div>
    </nav>
  );
}


export default RetailNavbar;
