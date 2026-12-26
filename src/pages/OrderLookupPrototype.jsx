import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  Package,
  Truck,
  CheckCircle2,
  Clock,
  MapPin,
  ExternalLink,
  LifeBuoy,
  ArrowLeft,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';
import RetailNavbar from '../components/retail/RetailNavbar';
import RetailFooter from '../components/retail/RetailFooter';
import SupportIssueModal from '../components/prototype/SupportIssueModal';
import { formatCents } from '../data/prototypeCatalog';
import {
  getOrders,
  findOrderForLookup,
  PROTOTYPE_UPDATED_EVENT,
} from '../utils/prototypeStore';
import {
  isLiveBackendEnabled,
  lookupOrder,
} from '../services/ecommerceApi';
import { trackTelemetry } from '../utils/telemetry';

const PROGRESS_STEPS = [
  { key: 'placed', label: 'Order Placed', icon: Clock },
  { key: 'processing', label: 'Packing', icon: Package },
  { key: 'shipped', label: 'Shipped', icon: Truck },
  { key: 'delivered', label: 'Delivered', icon: CheckCircle2 },
];

function getStepIndex(fulfillmentStatus) {
  switch (fulfillmentStatus) {
    case 'unfulfilled':
      return 0;
    case 'processing':
      return 1;
    case 'shipped':
      return 2;
    case 'delivered':
      return 3;
    default:
      return 0;
  }
}

function getCarrierTrackingUrl(carrier, trackingNumber) {
  const num = encodeURIComponent((trackingNumber || '').trim());
  switch ((carrier || '').toUpperCase()) {
    case 'UPS':
      return `https://www.ups.com/track?tracknum=${num}`;
    case 'FEDEX':
      return `https://www.fedex.com/fedextrack/?trknbr=${num}`;
    case 'DHL':
      return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${num}`;
    case 'USPS':
    default:
      return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${num}`;
  }
}

function formatDate(isoString) {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

function mapApiFulfillmentStatus(status) {
  switch ((status || '').toUpperCase()) {
    case 'PACKED':
      return 'processing';
    case 'SHIPPED':
      return 'shipped';
    case 'DELIVERED':
      return 'delivered';
    case 'CANCELLED':
      return 'cancelled';
    case 'NEW':
    default:
      return 'unfulfilled';
  }
}

function normalizeLiveLookupOrder(apiOrder) {
  if (!apiOrder) return null;
  const shipments = Array.isArray(apiOrder.shipments) ? apiOrder.shipments : [];
  const latestShipment = shipments.length > 0 ? shipments[shipments.length - 1] : null;

  return {
    orderId: apiOrder.orderNumber,
    paymentStatus: (apiOrder.paymentStatus || 'PAID').toLowerCase(),
    fulfillmentStatus: mapApiFulfillmentStatus(apiOrder.fulfillmentStatus),
    isGift: Boolean(apiOrder.isGift),
    destinationSummary: apiOrder.destinationSummary || '',
    trackingInfo: latestShipment
      ? {
          carrier: latestShipment.carrier,
          trackingNumber: latestShipment.trackingNumber,
          trackingUrl: latestShipment.trackingUrl,
        }
      : null,
    items: (apiOrder.items || []).map((item, idx) => ({
      ...item,
      lineKey: item.lineKey || `${item.sku || 'item'}-${idx}`,
    })),
    subtotalCents: apiOrder.subtotalCents || 0,
    shippingCents: apiOrder.shippingCents || 0,
    taxCents: apiOrder.taxCents || 0,
    grandTotalCents: apiOrder.grandTotalCents || 0,
  };
}

function OrderLookupPrototype() {
  const liveBackendEnabled = isLiveBackendEnabled();
  const [searchParams] = useSearchParams();
  const initialOrderId = searchParams.get('orderId') || '';
  const initialEmail = searchParams.get('email') || '';

  const [orderIdInput, setOrderIdInput] = useState(initialOrderId);
  const [emailInput, setEmailInput] = useState(initialEmail);
  const [lookupQuery, setLookupQuery] = useState(() =>
    initialOrderId && initialEmail
      ? { orderId: initialOrderId, email: initialEmail }
      : null
  );
  const [hasSearched, setHasSearched] = useState(
    Boolean(initialOrderId && initialEmail)
  );
  const [liveOrder, setLiveOrder] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [ordersVersion, setOrdersVersion] = useState(0);
  const [isSupportOpen, setIsSupportOpen] = useState(false);

  useEffect(() => {
    const handleUpdate = () => setOrdersVersion((v) => v + 1);
    window.addEventListener(PROTOTYPE_UPDATED_EVENT, handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener(PROTOTYPE_UPDATED_EVENT, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  useEffect(() => {
    if (!liveBackendEnabled || !lookupQuery) return undefined;
    let cancelled = false;

    async function fetchLiveOrder() {
      setIsSearching(true);
      setLookupError('');
      try {
        const res = await lookupOrder({
          orderNumber: lookupQuery.orderId,
          email: lookupQuery.email,
        });
        if (cancelled) return;
        if (res.statusCode === 200 && res.body?.orderNumber) {
          setLiveOrder(normalizeLiveLookupOrder(res.body));
          trackTelemetry('order_lookup', { outcome: 'found' });
        } else if (res.statusCode === 404) {
          setLiveOrder(null);
          trackTelemetry('order_lookup', { outcome: 'not_found' });
        } else {
          setLiveOrder(null);
          setLookupError(res.body?.error || 'Unable to look up order right now.');
          trackTelemetry('order_lookup', { outcome: 'error' });
        }
      } catch {
        if (!cancelled) {
          setLiveOrder(null);
          setLookupError('Unable to reach order lookup service. Please try again.');
          trackTelemetry('order_lookup', { outcome: 'error' });
        }
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }

    fetchLiveOrder();
    return () => {
      cancelled = true;
    };
  }, [liveBackendEnabled, lookupQuery]);

  const availableSampleOrders = useMemo(() => {
    void ordersVersion;
    if (liveBackendEnabled) return [];
    return getOrders().slice(0, 2);
  }, [ordersVersion, liveBackendEnabled]);

  const matchedOrder = useMemo(() => {
    void ordersVersion;
    if (!lookupQuery) return null;
    if (liveBackendEnabled) return liveOrder;
    return findOrderForLookup(lookupQuery.orderId, lookupQuery.email);
  }, [lookupQuery, ordersVersion, liveBackendEnabled, liveOrder]);

  const handleLookupSubmit = (e) => {
    e.preventDefault();
    setHasSearched(true);
    setLookupError('');
    const trimmedOrderId = orderIdInput.trim();
    const trimmedEmail = emailInput.trim();
    if (!liveBackendEnabled) {
      const localMatch = findOrderForLookup(trimmedOrderId, trimmedEmail);
      trackTelemetry('order_lookup', { outcome: localMatch ? 'found' : 'not_found' });
    }
    setLookupQuery({
      orderId: trimmedOrderId,
      email: trimmedEmail,
    });
  };

  const handleTrySample = (sampleOrder) => {
    setOrderIdInput(sampleOrder.orderId);
    setEmailInput(sampleOrder.customerEmail);
    setHasSearched(true);
    setLookupQuery({
      orderId: sampleOrder.orderId,
      email: sampleOrder.customerEmail,
    });
  };

  const activeStepIndex = matchedOrder
    ? getStepIndex(matchedOrder.fulfillmentStatus)
    : 0;

  return (
    <div className="flex flex-col min-h-screen bg-[#FDFBF9] text-[#2B201D]">
      <RetailNavbar positionClass="sticky top-0 z-40 bg-[#FDFBF9]/95 backdrop-blur-md border-b border-[#E9DEC4]/60" />

      <main className="flex-grow py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto space-y-8">
          {/* Header */}
          <div className="text-center space-y-2">
            <Link
              to="/browse"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B8725C] hover:text-[#AA6767] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Shop</span>
            </Link>
            <h1 className="text-3xl sm:text-4xl font-serif font-light text-[#B8725C] tracking-wide">
              Track Your Order
            </h1>
            <p className="text-xs sm:text-sm text-[#2B201D]/75 max-w-lg mx-auto leading-relaxed">
              Enter your order number and email address to see packing progress and shipping updates.
            </p>
          </div>

          {/* Lookup Form Card */}
          <form
            onSubmit={handleLookupSubmit}
            className="bg-white rounded-3xl border border-[#E9DEC4] shadow-sm p-6 sm:p-8 space-y-5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="lookup-order-id"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-[#3B2A22] mb-1.5"
                >
                  Order Number
                </label>
                <input
                  id="lookup-order-id"
                  type="text"
                  required
                  placeholder="e.g., ord_TR260415B"
                  value={orderIdInput}
                  onChange={(e) => setOrderIdInput(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#FDFBF9] border border-[#E9DEC4] text-xs font-mono text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                />
              </div>

              <div>
                <label
                  htmlFor="lookup-email"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-[#3B2A22] mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="lookup-email"
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#FDFBF9] border border-[#E9DEC4] text-xs text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              {/* Localhost quick-fill helper */}
              {availableSampleOrders.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#2B201D]/70">
                  <span>Try a sample order:</span>
                  {availableSampleOrders.map((sample) => (
                    <button
                      key={sample.orderId}
                      type="button"
                      onClick={() => handleTrySample(sample)}
                      className="px-2.5 py-1 rounded-full bg-[#F5EFE6] hover:bg-[#E9DEC4] text-[#3B2A22] border border-[#D4C3B0] font-mono text-[10px] font-semibold transition-colors"
                    >
                      {sample.orderId} ({sample.fulfillmentStatus})
                    </button>
                  ))}
                </div>
              )}

              <button
                type="submit"
                disabled={isSearching}
                className="px-6 py-3 rounded-full bg-[#B8725C] hover:bg-[#AA6767] disabled:opacity-60 text-white text-xs font-semibold uppercase tracking-wider shadow-sm transition-colors inline-flex items-center justify-center gap-2 sm:ml-auto"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{isSearching ? 'Searching...' : 'Find Order'}</span>
              </button>
            </div>
          </form>

          {/* Lookup Error Banner */}
          {lookupError && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-2xl p-4 text-xs font-medium text-center">
              {lookupError}
            </div>
          )}

          {/* Not Found State */}
          {hasSearched && !isSearching && !lookupError && !matchedOrder && (
            <div className="bg-white rounded-3xl border border-[#E9DEC4] p-8 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-[#B8725C] mx-auto" />
              <h2 className="font-serif text-lg text-[#2B201D]">
                We couldn&apos;t find a matching order
              </h2>
              <p className="text-xs text-[#2B201D]/70 max-w-md mx-auto leading-relaxed">
                Double-check your order number (for example <span className="font-mono">ord_TR260415B</span>) and the email address used at checkout.
              </p>
              <button
                type="button"
                onClick={() => setIsSupportOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B8725C] hover:underline pt-1"
              >
                <LifeBuoy className="w-3.5 h-3.5" />
                <span>Still need help? Contact support</span>
              </button>
            </div>
          )}

          {/* Matched Order Details */}
          {matchedOrder && (
            <div className="bg-white rounded-3xl border border-[#E9DEC4] shadow-sm overflow-hidden">
              {/* Top Summary Bar */}
              <div className="p-6 sm:p-8 bg-[#F4ECE1]/50 border-b border-[#E9DEC4] flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#3B2A22]/70">
                    Order Number
                  </span>
                  <h2 className="font-mono text-xl font-bold text-[#2B201D] mt-0.5">
                    {matchedOrder.orderId}
                  </h2>
                  {(matchedOrder.createdAt || matchedOrder.customerName) && (
                    <p className="text-xs text-[#2B201D]/70 mt-1">
                      {[
                        matchedOrder.createdAt ? `Placed ${formatDate(matchedOrder.createdAt)}` : null,
                        matchedOrder.customerName,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-xs font-semibold px-3 py-1 rounded-full ${
                      matchedOrder.paymentStatus === 'refunded'
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : 'bg-[#E8F3EC] text-[#1B4332] border border-[#B7D7C2]'
                    }`}
                  >
                    {matchedOrder.paymentStatus === 'refunded' ? 'Refunded' : 'Paid'}
                  </span>

                  <button
                    type="button"
                    onClick={() => setIsSupportOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-[#FDFBF9] border border-[#D4C3B0] text-xs font-medium text-[#3B2A22] transition-colors"
                  >
                    <LifeBuoy className="w-3.5 h-3.5 text-[#B8725C]" />
                    <span>Having issues with this order?</span>
                  </button>
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-8">
                {/* 4-Step Progress Tracker */}
                {matchedOrder.paymentStatus === 'refunded' ||
                matchedOrder.fulfillmentStatus === 'cancelled' ? (
                  <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
                    This order was cancelled and refunded. Please reach out if you have any questions.
                  </div>
                ) : (
                  <div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {PROGRESS_STEPS.map((step, idx) => {
                        const StepIcon = step.icon;
                        const isCompleted = idx <= activeStepIndex;
                        const isCurrent = idx === activeStepIndex;

                        return (
                          <div
                            key={step.key}
                            className={`p-3.5 rounded-2xl border transition-colors ${
                              isCurrent
                                ? 'bg-[#F5EFE6] border-[#B8725C] text-[#3B2A22]'
                                : isCompleted
                                ? 'bg-[#E8F3EC]/70 border-[#B7D7C2] text-[#1B4332]'
                                : 'bg-[#FDFBF9] border-[#E9DEC4] text-[#2B201D]/45'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-2">
                              <StepIcon className="w-4 h-4" />
                              <span className="text-[10px] font-bold uppercase tracking-wider">
                                Step {idx + 1}
                              </span>
                            </div>
                            <p className="text-xs font-semibold">{step.label}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Track Package Banner (when shipped) */}
                {matchedOrder.trackingInfo && (
                  <div className="p-5 rounded-2xl bg-[#E8F3EC]/55 border border-[#B7D7C2] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#1B4332] flex items-center gap-1.5">
                        <Truck className="w-4 h-4" />
                        <span>
                          Shipped via {matchedOrder.trackingInfo.carrier}
                        </span>
                      </p>
                      <p className="font-mono text-sm font-semibold text-[#2B201D] mt-1">
                        {matchedOrder.trackingInfo.trackingNumber}
                      </p>
                      {matchedOrder.trackingInfo.note && (
                        <p className="text-xs text-[#2B201D]/75 mt-1">
                          {matchedOrder.trackingInfo.note}
                        </p>
                      )}
                    </div>

                    <a
                      href={
                        matchedOrder.trackingInfo.trackingUrl ||
                        getCarrierTrackingUrl(
                          matchedOrder.trackingInfo.carrier,
                          matchedOrder.trackingInfo.trackingNumber
                        )
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-5 py-2.5 rounded-full bg-[#B8725C] hover:bg-[#AA6767] text-white text-xs font-semibold uppercase tracking-wider shadow-xs transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <span>Track Package</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}

                {/* Itemized Order Summary */}
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-widest text-[#3B2A22] mb-3">
                    Items in Your Order
                  </h3>
                  <div className="divide-y divide-[#E9DEC4]/70 border border-[#E9DEC4] rounded-2xl overflow-hidden bg-[#FDFBF9]/50">
                    {matchedOrder.items.map((item) => (
                      <div key={item.lineKey} className="p-4 flex items-start gap-4">
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-16 h-16 rounded-xl object-cover border border-[#E9DEC4] flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[#2B201D]">
                            {item.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-[#2B201D]/70">
                            {item.variantLabel && <span>{item.variantLabel}</span>}
                            <span>· Qty {item.quantity}</span>
                          </div>
                          {item.personalizationNote && (
                            <p className="mt-2 text-xs text-[#8F3D29] bg-[#FBEAE5]/80 border border-[#E5B8AA] px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5">
                              <MessageSquare className="w-3.5 h-3.5 text-[#8F3D29]" />
                              <span>“{item.personalizationNote}”</span>
                            </p>
                          )}
                        </div>
                        <span className="text-sm font-semibold text-[#2B201D] whitespace-nowrap">
                          {formatCents(item.lineTotalCents)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Shipping & Totals */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="p-4 rounded-2xl bg-[#FDFBF9] border border-[#E9DEC4]">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-[#3B2A22] flex items-center gap-1.5 mb-2">
                      <MapPin className="w-3.5 h-3.5 text-[#B8725C]" /> Shipping Destination
                    </p>
                    {matchedOrder.customerName && (
                      <p className="text-xs font-semibold text-[#2B201D]">
                        {matchedOrder.customerName.split(' ')[0]}
                      </p>
                    )}
                    <p className="text-xs text-[#2B201D]/75 mt-1 leading-relaxed">
                      {matchedOrder.destinationSummary ||
                        `${matchedOrder.shippingAddress?.city || ''}, ${matchedOrder.shippingAddress?.state || ''}`}
                    </p>
                    <p className="text-[11px] text-[#2B201D]/55 mt-1.5">
                      Full street address hidden for your privacy.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#FDFBF9] border border-[#E9DEC4] space-y-1.5 text-xs">
                    <div className="flex justify-between text-[#2B201D]/75">
                      <span>Subtotal</span>
                      <span>{formatCents(matchedOrder.subtotalCents)}</span>
                    </div>
                    <div className="flex justify-between text-[#2B201D]/75">
                      <span>Shipping</span>
                      <span>
                        {matchedOrder.shippingCents === 0
                          ? 'Free'
                          : formatCents(matchedOrder.shippingCents)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#2B201D]/75">
                      <span>Estimated Tax</span>
                      <span>{formatCents(matchedOrder.taxCents)}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-[#E9DEC4] text-sm font-semibold text-[#2B201D]">
                      <span>Total Paid</span>
                      <span className="text-[#B8725C]">
                        {formatCents(matchedOrder.grandTotalCents)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {isSupportOpen && (
        <SupportIssueModal
          isOpen
          onClose={() => setIsSupportOpen(false)}
          defaultContext="Order Lookup"
          orderNumber={matchedOrder?.orderId || orderIdInput}
        />
      )}

      <RetailFooter />
    </div>
  );
}

export default OrderLookupPrototype;
