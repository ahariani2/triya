import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, ShoppingBag } from 'lucide-react';
import logoImg from '../assets/logo.webp';
import { trackClick } from '../utils/analytics';
import {
  calculateCartTotals,
  getCart,
  PROTOTYPE_UPDATED_EVENT,
} from '../utils/prototypeStore';

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [bagCount, setBagCount] = useState(
    () => calculateCartTotals(getCart()).itemCount
  );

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

  useEffect(() => {
    const syncBagCount = () => {
      setBagCount(calculateCartTotals(getCart()).itemCount);
    };
    window.addEventListener(PROTOTYPE_UPDATED_EVENT, syncBagCount);
    window.addEventListener('storage', syncBagCount);
    return () => {
      window.removeEventListener(PROTOTYPE_UPDATED_EVENT, syncBagCount);
      window.removeEventListener('storage', syncBagCount);
    };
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
          <div className="hidden md:flex items-center space-x-7 lg:space-x-9">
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
            <Link
              to="/browse"
              onClick={() => trackClick('shop_retail', 'navbar')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-triya-coral text-triya-coral hover:bg-triya-coral hover:text-white font-lato text-xs font-bold tracking-widest uppercase transition-colors duration-250 whitespace-nowrap"
            >
              Shop Retail
            </Link>
            {bagCount > 0 && (
              <Link
                to="/browse?bag=1"
                onClick={() => trackClick('bag_shortcut', 'navbar')}
                aria-label={`View shopping bag (${bagCount} items)`}
                className="relative inline-flex items-center justify-center p-2.5 rounded-full text-triya-coral hover:bg-triya-coral hover:text-white border border-triya-coral/60 bg-white/80 transition-colors duration-200 shrink-0"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="absolute -top-1 -right-1 bg-triya-coral border-2 border-white text-white text-[10px] font-bold min-w-[20px] h-5 px-1 rounded-full flex items-center justify-center leading-none">
                  {bagCount}
                </span>
              </Link>
            )}
            {/* Primary CTA */}
            <a 
              href="#contact" 
              onClick={(e) => handleScroll(e, 'contact', 'get_quote')}
              className="bg-triya-coral hover:bg-triya-terracotta text-white font-lato text-sm font-extrabold tracking-widest px-6 py-3 rounded-full transition-all duration-300 transform hover:scale-105 shadow-md whitespace-nowrap"
            >
              Get a Quote!
            </a>
          </div>

          {/* Mobile actions: live bag count (if > 0) + menu button */}
          <div className="md:hidden flex items-center gap-2.5">
            {bagCount > 0 && (
              <Link
                to="/browse?bag=1"
                onClick={() => {
                  trackClick('bag_shortcut', 'navbar');
                  setIsOpen(false);
                }}
                aria-label={`View shopping bag (${bagCount} items)`}
                className="relative inline-flex items-center justify-center p-2 rounded-full text-triya-coral hover:bg-triya-coral hover:text-white border border-triya-coral/60 bg-white/80 transition-colors duration-200"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="absolute -top-1 -right-1 bg-triya-coral border-2 border-white text-white text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center leading-none">
                  {bagCount}
                </span>
              </Link>
            )}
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
          <Link
            to="/browse"
            onClick={() => {
              trackClick('shop_retail', 'navbar');
              setIsOpen(false);
            }}
            className="flex items-center justify-between font-lato text-sm font-bold tracking-widest text-triya-coral hover:text-triya-terracotta py-2 border-b border-triya-peach/20"
          >
            <span>SHOP RETAIL</span>
            {bagCount > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-bold bg-triya-coral/10 text-triya-coral px-2.5 py-0.5 rounded-full">
                <ShoppingBag className="w-3.5 h-3.5" />
                {bagCount}
              </span>
            )}
          </Link>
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

