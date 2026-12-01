import { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';
import logoImg from '../../assets/logo.webp';

function RetailNavbar({ positionClass = 'fixed top-0 left-0 right-0 z-50' }) {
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
    <nav className={`${positionClass} transition-all duration-300 ${
      isScrolled ? 'glass-nav py-1.5' : 'bg-[#FDFBF9]/80 backdrop-blur-sm py-2.5'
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
              href="#" 
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
                setIsOpen(false);
              }}
              className="text-sm font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors duration-300"
            >
              Home
            </a>
            <a 
              href="#/business" 
              className="text-sm font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors duration-300"
            >
              Business Orders
            </a>
            <a 
              href="#browse" 
              onClick={(e) => handleScroll(e, 'browse')}
              className="text-sm font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors duration-300"
            >
              Shop
            </a>
            <a 
              href="#contact" 
              onClick={(e) => handleScroll(e, 'contact')}
              className="text-sm font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors duration-300"
            >
              Contact
            </a>
            <a 
              href="https://triyadesigns.blogspot.com/search/label"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors duration-300"
            >
              Blog
            </a>
          </div>

          {/* Cross-Link CTA */}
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
            href="#"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
              setIsOpen(false);
            }}
            className="text-base font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors py-1"
          >
            Home
          </a>
          <a
            href="#/business"
            onClick={() => setIsOpen(false)}
            className="text-base font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors py-1"
          >
            Business Orders
          </a>
          <a
            href="#browse"
            onClick={(e) => handleScroll(e, 'browse')}
            className="text-base font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors py-1"
          >
            Shop
          </a>
          <a
            href="#contact"
            onClick={(e) => handleScroll(e, 'contact')}
            className="text-base font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors py-1"
          >
            Contact
          </a>
          <a
            href="https://triyadesigns.blogspot.com/search/label"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setIsOpen(false)}
            className="text-base font-medium text-[#2B201D] hover:text-[#B8725C] transition-colors py-1"
          >
            Blog
          </a>
        </div>
      </div>
    </nav>
  );
}


export default RetailNavbar;
