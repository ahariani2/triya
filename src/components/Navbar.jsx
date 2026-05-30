import React from 'react';
import { Menu, X } from 'lucide-react';

export default function Navbar() {
  const [isOpen, setIsOpen] = React.useState(false);

  const toggleMenu = () => setIsOpen(!isOpen);

  return (
    <nav className="glass-nav sticky top-0 z-50 transition-all duration-300">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Logo */}
          <div className="flex-shrink-0">
            <a href="#" className="font-serif text-2xl tracking-wider font-extrabold text-triya-terracotta hover:text-triya-coral transition-colors duration-250">
              TRIYA DESIGNS
            </a>
          </div>

          {/* Desktop Nav Links */}
          <div className="hidden md:flex items-center space-x-10">
            <a href="#product-types" className="font-lato text-sm font-bold tracking-widest text-triya-espresso hover:text-triya-coral transition-colors duration-250">
              SERVICES
            </a>
            <a href="#process" className="font-lato text-sm font-bold tracking-widest text-triya-espresso hover:text-triya-coral transition-colors duration-250">
              THE PROCESS
            </a>
            <a href="#pricing" className="font-lato text-sm font-bold tracking-widest text-triya-espresso hover:text-triya-coral transition-colors duration-250">
              PRICING
            </a>
            <a href="#contact" className="font-lato text-sm font-bold tracking-widest text-triya-espresso hover:text-triya-coral transition-colors duration-250">
              CONTACT
            </a>
            
            {/* Primary CTA */}
            <a 
              href="#contact" 
              className="bg-triya-coral hover:bg-triya-terracotta text-white font-lato text-sm font-extrabold tracking-widest px-6 py-3 rounded-full transition-all duration-300 transform hover:scale-105 shadow-md"
            >
              Contact Us to Order!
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
            onClick={toggleMenu}
            className="block font-lato text-sm font-bold tracking-widest text-triya-espresso hover:text-triya-coral py-2 border-b border-triya-peach/20"
          >
            SERVICES
          </a>
          <a 
            href="#process" 
            onClick={toggleMenu}
            className="block font-lato text-sm font-bold tracking-widest text-triya-espresso hover:text-triya-coral py-2 border-b border-triya-peach/20"
          >
            THE PROCESS
          </a>
          <a 
            href="#pricing" 
            onClick={toggleMenu}
            className="block font-lato text-sm font-bold tracking-widest text-triya-espresso hover:text-triya-coral py-2 border-b border-triya-peach/20"
          >
            PRICING
          </a>
          <a 
            href="#contact" 
            onClick={toggleMenu}
            className="block font-lato text-sm font-bold tracking-widest text-triya-espresso hover:text-triya-coral py-2 border-b border-triya-peach/20"
          >
            CONTACT
          </a>
          <a 
            href="#contact" 
            onClick={toggleMenu}
            className="block text-center bg-triya-coral hover:bg-triya-terracotta text-white font-lato text-sm font-extrabold tracking-widest py-3 rounded-full shadow-md transition-colors"
          >
            Contact Us to Order!
          </a>
        </div>
      </div>
    </nav>
  );
}
