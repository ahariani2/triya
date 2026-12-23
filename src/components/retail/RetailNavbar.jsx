import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, ShoppingBag } from 'lucide-react';
import logoImg from '../../assets/logo.webp';
import {
  calculateCartTotals,
  getCart,
  PROTOTYPE_UPDATED_EVENT,
} from '../../utils/prototypeStore';

const NAV_ITEMS = [
  { label: 'Shop', to: '/browse', type: 'route' },
  { label: 'Track Order', to: '/order/lookup', type: 'route' },
  { label: 'FAQ', to: '/faq', type: 'route' },
  { label: 'Contact', href: '#contact', type: 'anchor' },
  {
    label: 'Blog',
    href: 'https://triyadesigns.blogspot.com/search/label',
    type: 'external',
  },
];

function RetailNavbar({
  positionClass = 'fixed top-0 left-0 right-0 z-50',
  bagCount,
  onOpenBag,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const [openPath, setOpenPath] = useState(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [storeBagCount, setStoreBagCount] = useState(
    () => calculateCartTotals(getCart()).itemCount
  );
  const isOpen = openPath === location.pathname;
  const setIsOpen = (next) => {
    const resolved = typeof next === 'function' ? next(isOpen) : next;
    setOpenPath(resolved ? location.pathname : null);
  };

  const resolvedBagCount =
    typeof bagCount === 'number' ? bagCount : storeBagCount;

  useEffect(() => {
    const handleScrollListener = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScrollListener);
    return () => window.removeEventListener('scroll', handleScrollListener);
  }, []);

  useEffect(() => {
    if (typeof bagCount === 'number') return undefined;
    const syncBagCount = () => {
      setStoreBagCount(calculateCartTotals(getCart()).itemCount);
    };
    window.addEventListener(PROTOTYPE_UPDATED_EVENT, syncBagCount);
    window.addEventListener('storage', syncBagCount);
    return () => {
      window.removeEventListener(PROTOTYPE_UPDATED_EVENT, syncBagCount);
      window.removeEventListener('storage', syncBagCount);
    };
  }, [bagCount]);

  const handleAnchorScroll = (e, id) => {
    e.preventDefault();
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
    setIsOpen(false);
  };

  const handleBagClick = () => {
    setIsOpen(false);
    if (typeof onOpenBag === 'function') {
      onOpenBag();
      return;
    }
    navigate('/browse?bag=1');
  };

  const renderNavItem = (item, isMobile = false) => {
    const isActive = item.type === 'route' && location.pathname === item.to;
    const baseClass = isMobile
      ? `block py-2 text-base font-medium whitespace-nowrap transition-colors ${
          isActive
            ? 'text-[#B8725C]'
            : 'text-[#2B201D] hover:text-[#B8725C]'
        }`
      : `text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-200 ${
          isActive
            ? 'text-[#B8725C]'
            : 'text-[#2B201D] hover:text-[#B8725C]'
        }`;

    if (item.type === 'route') {
      return (
        <Link
          key={item.label}
          to={item.to}
          onClick={() => {
            if (item.to === location.pathname) {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
            setIsOpen(false);
          }}
          className={baseClass}
        >
          {item.label}
        </Link>
      );
    }

    if (item.type === 'anchor') {
      return (
        <a
          key={item.label}
          href={item.href}
          onClick={(e) => handleAnchorScroll(e, item.href.slice(1))}
          className={baseClass}
        >
          {item.label}
        </a>
      );
    }

    return (
      <a
        key={item.label}
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => setIsOpen(false)}
        className={baseClass}
      >
        {item.label}
      </a>
    );
  };

  return (
    <nav
      className={`${positionClass} transition-all duration-300 ${
        isScrolled
          ? 'glass-nav py-1.5 shadow-xs'
          : 'bg-[#FDFBF9]/90 backdrop-blur-sm py-2'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 h-16">
          {/* Brand Logo */}
          <Link
            to="/browse"
            onClick={() => {
              if (location.pathname === '/browse' || location.pathname === '/') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
              setIsOpen(false);
            }}
            className="flex items-center shrink-0"
          >
            <img
              src={logoImg}
              alt="Triya Designs brand logo"
              className="h-[40px] sm:h-[44px] lg:h-[48px] w-auto transition-transform duration-300 hover:scale-[1.02]"
            />
          </Link>

          {/* Desktop Nav Items (lg+ only so tablets have an uncluttered bar) */}
          <div className="hidden lg:flex items-center gap-5 xl:gap-7">
            {NAV_ITEMS.map((item) => renderNavItem(item, false))}
          </div>

          {/* Right Actions: B2B CTA (lg+), Bag Button (all sizes), Hamburger (<lg) */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <Link
              to="/business"
              className="hidden lg:inline-flex items-center justify-center px-4 py-2 border border-[#B8725C] text-[#B8725C] text-xs font-semibold uppercase tracking-wider rounded-full hover:bg-[#B8725C] hover:text-white transition-all duration-300 whitespace-nowrap shrink-0"
            >
              Custom Confetti &amp; B2B
            </Link>

            <button
              type="button"
              onClick={handleBagClick}
              aria-label={
                resolvedBagCount > 0
                  ? `View shopping bag (${resolvedBagCount} items)`
                  : 'View shopping bag'
              }
              className="relative inline-flex items-center justify-center p-2.5 rounded-full text-[#2B201D] hover:text-[#B8725C] hover:bg-[#F4ECE1]/70 border border-[#E9DEC4] bg-white/80 transition-colors duration-200 shrink-0"
            >
              <ShoppingBag className="w-5 h-5" />
              {resolvedBagCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-[#B8725C] border-2 border-[#FDFBF9] text-white text-[10px] font-bold min-w-[20px] h-5 px-1 rounded-full flex items-center justify-center leading-none">
                  {resolvedBagCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsOpen((prev) => !prev)}
              className="lg:hidden inline-flex items-center justify-center p-2 rounded-full text-[#B8725C] hover:bg-[#F4ECE1] focus:outline-none transition-colors duration-200 shrink-0"
              aria-expanded={isOpen}
              aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
            >
              {isOpen ? (
                <X className="h-6 w-6" />
              ) : (
                <Menu className="h-6 w-6" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Menu Drawer (<lg) */}
      <div
        className={`lg:hidden overflow-hidden transition-all duration-300 ${
          isOpen
            ? 'max-h-[420px] opacity-100 border-t border-[#E9DEC4]/80 bg-[#FDFBF9] px-4 sm:px-6 pb-5 pt-3 shadow-md'
            : 'max-h-0 opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex flex-col divide-y divide-[#E9DEC4]/50">
          {NAV_ITEMS.map((item) => renderNavItem(item, true))}
        </div>
        <div className="pt-4 mt-2 border-t border-[#E9DEC4]">
          <Link
            to="/business"
            onClick={() => setIsOpen(false)}
            className="w-full inline-flex items-center justify-center px-5 py-2.5 border border-[#B8725C] text-[#B8725C] text-xs font-semibold uppercase tracking-wider rounded-full hover:bg-[#B8725C] hover:text-white transition-colors whitespace-nowrap"
          >
            Custom Confetti &amp; B2B
          </Link>
        </div>
      </div>
    </nav>
  );
}

export default RetailNavbar;
