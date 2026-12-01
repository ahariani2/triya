import React, { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';
import logoImg from '../assets/logo.webp';
import { trackClick } from '../utils/analytics';

export default function Navbar() {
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

  const toggleMenu = () => setIsOpen(!isOpen);

  const handleScroll = (e, id, label) => {
    e.preventDefault();
    trackClick(label || id, 'navbar');
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
    setIsOpen(false); // Close mobile menu if open
  };


  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
      isScrolled ? 'glass-nav py-1.5 shadow-sm' : 'bg-transparent py-2.5'
    }`}>
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-18">
          {/* Logo */}
          <div className="flex-shrink-0">
            <a 
              href="#/business" 
              onClick={(e) => {
                e.preventDefault();
                trackClick('logo', 'navbar');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center"
            >
              <img 
                src={logoImg} 
                alt="Triya Designs brand logo" 
                className="h-[44px] md:h-[50px] w-auto transform hover:scale-102 transition-transform duration-250"
              />
            </a>
          </div>

          {/* Desktop Nav Links */}
          <div className="hidden md:flex items-center space-x-10">
            <a 
              href="#product-types" 
              onClick={(e) => handleScroll(e, 'product-types', 'services')}
              className="font-lato text-sm font-bold tracking-widest text-triya-espresso hover:text-triya-coral transition-colors duration-250"
            >
              SERVICES
            </a>
            <a 
              href="#process" 
              onClick={(e) => handleScroll(e, 'process', 'process')}
              className="font-lato text-sm font-bold tracking-widest text-triya-espresso hover:text-triya-coral transition-colors duration-250"
            >
              THE PROCESS
            </a>
            <a 
              href="#pricing" 
              onClick={(e) => handleScroll(e, 'pricing', 'pricing')}
              className="font-lato text-sm font-bold tracking-widest text-triya-espresso hover:text-triya-coral transition-colors duration-250"
            >
              PRICING
            </a>
            {/* Primary CTA */}
            <a 
              href="#contact" 
              onClick={(e) => handleScroll(e, 'contact', 'get_quote')}
              className="bg-triya-coral hover:bg-triya-terracotta text-white font-lato text-sm font-extrabold tracking-widest px-6 py-3 rounded-full transition-all duration-300 transform hover:scale-105 shadow-md"
            >
              Get a Quote!
            </a>
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center">
            <button
              onClick={toggleMenu}
              className="text-triya-espresso hover:text-triya-coral focus:outline-none transition-colors duration-250"
              aria-label="Toggle navigation menu"
            >
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      <div className={`md:hidden glass-nav absolute left-0 right-0 border-b border-triya-apricot transition-all duration-300 ease-in-out ${isOpen ? 'opacity-100 translate-y-0 visible' : 'opacity-0 -translate-y-4 invisible h-0'}`}>
        <div className="px-6 pt-4 pb-6 space-y-4 shadow-xl">
          <a 
            href="#product-types" 
            onClick={(e) => handleScroll(e, 'product-types', 'services')}
            className="block font-lato text-sm font-bold tracking-widest text-triya-espresso hover:text-triya-coral py-2 border-b border-triya-peach/20"
          >
            SERVICES
          </a>
          <a 
            href="#process" 
            onClick={(e) => handleScroll(e, 'process', 'process')}
            className="block font-lato text-sm font-bold tracking-widest text-triya-espresso hover:text-triya-coral py-2 border-b border-triya-peach/20"
          >
            THE PROCESS
          </a>
          <a 
            href="#pricing" 
            onClick={(e) => handleScroll(e, 'pricing', 'pricing')}
            className="block font-lato text-sm font-bold tracking-widest text-triya-espresso hover:text-triya-coral py-2 border-b border-triya-peach/20"
          >
            PRICING
          </a>
          <a 
            href="#contact" 
            onClick={(e) => handleScroll(e, 'contact', 'get_quote')}
            className="block text-center bg-triya-coral hover:bg-triya-terracotta text-white font-lato text-sm font-extrabold tracking-widest py-3 rounded-full shadow-md transition-colors font-bold"
          >
            Get a Quote!
          </a>
        </div>
      </div>
    </nav>
  );
}

