import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { RotateCcw, Store, PackageCheck, Search, Check } from 'lucide-react';
import {
  getOrders,
  resetPrototypeStore,
  PROTOTYPE_UPDATED_EVENT,
} from '../../utils/prototypeStore';

function getUnfulfilledCount() {
  return getOrders().filter(
    (order) => order.paymentStatus === 'paid' && order.fulfillmentStatus === 'unfulfilled'
  ).length;
}

function PrototypeBar() {
  const location = useLocation();
  const [unfulfilledCount, setUnfulfilledCount] = useState(() => getUnfulfilledCount());
  const [justReset, setJustReset] = useState(false);

  useEffect(() => {
    const handleUpdate = () => setUnfulfilledCount(getUnfulfilledCount());
    window.addEventListener(PROTOTYPE_UPDATED_EVENT, handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener(PROTOTYPE_UPDATED_EVENT, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  const handleReset = () => {
    resetPrototypeStore();
    setJustReset(true);
    setTimeout(() => setJustReset(false), 2000);
  };

  const isStorefront = location.pathname === '/browse';
  const isTrackOrder = location.pathname === '/order/lookup';
  const isFulfillment = location.pathname === '/admin/orders';

  return (
    <div className="sticky top-0 z-50 min-h-[40px] py-1.5 bg-[#2B201D] text-[#FDFBF9] border-b border-[#B8725C]/30">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        {/* Discreet Demo Preview indicator */}
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[#E9DEC4] font-medium tracking-wide whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-[#98A895]" />
            Demo Preview
          </span>
        </div>

        {/* Navigation + Reset */}
        <div className="flex flex-wrap items-center gap-1 sm:gap-2">
          <Link
            to="/browse"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-colors whitespace-nowrap ${
              isStorefront
                ? 'bg-[#B8725C] text-white font-semibold'
                : 'text-[#E9DEC4] hover:text-white hover:bg-white/10'
            }`}
          >
            <Store className="w-3 h-3" />
            <span>Storefront</span>
          </Link>

          <Link
            to="/order/lookup"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-colors whitespace-nowrap ${
              isTrackOrder
                ? 'bg-[#B8725C] text-white font-semibold'
                : 'text-[#E9DEC4] hover:text-white hover:bg-white/10'
            }`}
          >
            <Search className="w-3 h-3" />
            <span>Track Order</span>
          </Link>

          <span className="text-white/25 hidden sm:inline">|</span>

          <Link
            to="/admin/orders"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-colors whitespace-nowrap ${
              isFulfillment
                ? 'bg-[#B8725C] text-white font-semibold'
                : 'text-[#E9DEC4] hover:text-white hover:bg-white/10'
            }`}
          >
            <PackageCheck className="w-3 h-3" />
            <span>Fulfillment</span>
            {unfulfilledCount > 0 && (
              <span
                className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold leading-tight ${
                  isFulfillment
                    ? 'bg-white text-[#B8725C]'
                    : 'bg-[#B8725C] text-white'
                }`}
              >
                {unfulfilledCount}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[#E9DEC4] hover:text-white hover:bg-white/10 border border-white/15 transition-colors whitespace-nowrap ml-0.5"
            title="Reset bag and sample orders"
          >
            {justReset ? (
              <>
                <Check className="w-3 h-3 text-[#98A895]" />
                <span className="text-[#98A895] font-medium">Reset</span>
              </>
            ) : (
              <>
                <RotateCcw className="w-3 h-3" />
                <span className="hidden sm:inline">Reset Demo</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default PrototypeBar;
