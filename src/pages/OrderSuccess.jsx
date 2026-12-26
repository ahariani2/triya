import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, AlertCircle, Package, ArrowRight, Truck } from 'lucide-react';
import RetailNavbar from '../components/retail/RetailNavbar';
import RetailFooter from '../components/retail/RetailFooter';
import { formatCents } from '../data/prototypeCatalog';
import { clearCart, getOrders } from '../utils/prototypeStore';
import { getOrderSummary, isLiveBackendEnabled } from '../services/ecommerceApi';
import { computeEstimatedDeliveryRange } from '../../shared/utils/deliveryEstimate.js';

const POLL_INTERVAL_MS = 2000;
const MAX_POLL_ATTEMPTS = 8; // ~15s max polling window (TDD §6 #5)

/**
 * Scrub personalizationNote fields from localStorage on checkout completion (TDD §5.2).
 */
function scrubLocalPersonalizationNotes() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem('triya_personalization_draft');
    const cartRaw = window.localStorage.getItem('triya_prototype_cart_v2');
    if (cartRaw) {
      const parsed = JSON.parse(cartRaw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.map((item) => ({ ...item, personalizationNote: '' }));
        window.localStorage.setItem('triya_prototype_cart_v2', JSON.stringify(cleaned));
      }
    }
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

function isLocalDemoHost() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname || '';
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.startsWith('192.168.') ||
    (host.endsWith('.web.app') && host.includes('--'))
  );
}

function buildLocalOrderReceipt(sessionId) {
  const orders = getOrders();
  const matched =
    orders.find(
      (order) =>
        order.stripeSessionId === sessionId ||
        order.id === sessionId ||
        order.orderId === sessionId ||
        order.orderNumber === sessionId
    ) || (sessionId === 'cs_demo_confirmed' ? orders[0] : null);

  if (!matched) {
    return null;
  }

  return {
    status: 'confirmed',
    orderNumber: matched.orderNumber || matched.orderId,
    paymentStatus: 'PAID',
    fulfillmentStatus: 'NEW',
    customerFirstName: (matched.customerName || 'Customer').split(' ')[0],
    shippingCity: matched.shippingAddress?.city || '',
    shippingState: matched.shippingAddress?.state || '',
    isGift: Boolean(matched.gift),
    currency: 'USD',
    subtotalCents: matched.subtotalCents,
    shippingCents: matched.shippingCents,
    taxCents: matched.taxCents,
    discountCents: 0,
    grandTotalCents: matched.grandTotalCents,
    paidAt: matched.paidAt || null,
    createdAt: matched.createdAt || null,
    shippingTier: matched.shippingTier || 'STANDARD',
    items: (matched.items || []).map((item) => ({
      ...item,
      lineTotalCents:
        item.lineTotalCents ?? (item.unitPriceCents || 0) * (item.quantity || 1),
    })),
  };
}

async function defaultFetchSummary(sessionId) {
  if (sessionId === 'cs_demo_expired') {
    return {
      statusCode: 410,
      body: {
        status: 'expired',
        error: 'This receipt link has expired after 24 hours. Please use Order Lookup.',
        lookupPath: '/order/lookup',
      },
    };
  }

  const baseUrl = import.meta.env.VITE_FUNCTIONS_BASE_URL;
  const isDemoSession = sessionId.startsWith('cs_demo_') || sessionId.startsWith('ord_');

  if ((isLiveBackendEnabled() || baseUrl) && !isDemoSession) {
    try {
      const res = await getOrderSummary(sessionId);
      if ((res.statusCode >= 200 && res.statusCode < 500) || !isLocalDemoHost()) {
        return res;
      }
    } catch {
      if (!isLocalDemoHost()) {
        throw new Error('Unable to fetch order summary');
      }
    }
  }

  const localReceipt = buildLocalOrderReceipt(sessionId);
  if (!localReceipt) {
    return { statusCode: 404, body: { status: 'not_found' } };
  }

  return {
    statusCode: 200,
    body: localReceipt,
  };
}

function OrderSuccess({ fetchSummary = defaultFetchSummary, pollIntervalMs = POLL_INTERVAL_MS }) {
  const [searchParams] = useSearchParams();
  const sessionId = (searchParams.get('session_id') || '').trim();

  const [state, setState] = useState(() =>
    sessionId ? { phase: 'confirming', receipt: null } : { phase: 'missing', receipt: null }
  );

  useEffect(() => {
    if (!sessionId) return undefined;

    let cancelled = false;
    let timerId = null;

    async function poll(attempt) {
      try {
        const res = await fetchSummary(sessionId);
        if (cancelled) return;

        if (res.statusCode === 410 || res.body?.status === 'expired') {
          setState({ phase: 'expired', receipt: null });
          return;
        }

        if (res.statusCode === 200 && res.body?.status === 'confirmed') {
          scrubLocalPersonalizationNotes();
          clearCart();
          setState({ phase: 'confirmed', receipt: res.body });
          return;
        }

        if (res.statusCode === 200 && res.body?.status === 'confirming') {
          if (attempt + 1 >= MAX_POLL_ATTEMPTS) {
            setState({ phase: 'delayed', receipt: null });
          } else {
            timerId = setTimeout(() => poll(attempt + 1), pollIntervalMs);
          }
          return;
        }

        setState({ phase: 'not_found', receipt: null });
      } catch {
        if (!cancelled) {
          setState({ phase: 'delayed', receipt: null });
        }
      }
    }

    poll(0);

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [sessionId, fetchSummary, pollIntervalMs]);

  return (
    <div className="flex flex-col min-h-screen bg-[#FDFBF9] text-[#2B201D]">
      <RetailNavbar positionClass="sticky top-0 z-40 bg-[#FDFBF9]/95 backdrop-blur-md border-b border-[#E9DEC4]/60" />

      <main className="flex-grow py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto">
          {state.phase === 'confirming' && (
            <div className="bg-white rounded-3xl border border-[#E9DEC4] shadow-sm p-10 text-center space-y-4">
              <Clock className="w-10 h-10 text-[#B8725C] mx-auto animate-pulse" />
              <h1 className="text-2xl font-serif text-[#B8725C]">Confirming your order…</h1>
              <p className="text-xs text-[#2B201D]/75 max-w-md mx-auto leading-relaxed">
                We&apos;re finalizing your order receipt. This usually takes just a few seconds.
              </p>
            </div>
          )}

          {state.phase === 'confirmed' && state.receipt && (
            <div className="bg-white rounded-3xl border border-[#E9DEC4] shadow-sm overflow-hidden">
              <div className="p-8 bg-[#F4ECE1]/50 border-b border-[#E9DEC4] text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-[#E8F3EC] text-[#1B4332] border border-[#B7D7C2] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[#1B4332]">
                  Order Confirmed
                </p>
                <h1 className="text-3xl font-serif text-[#B8725C]">
                  Thank you, {state.receipt.customerFirstName}!
                </h1>
                <p className="text-xs font-mono text-[#2B201D]/75">
                  Order #{state.receipt.orderNumber} ·{' '}
                  {state.receipt.isGift ||
                  (!state.receipt.shippingCity && !state.receipt.shippingState)
                    ? 'Shipping to Gift recipient (hidden for privacy)'
                    : `Shipping to ${state.receipt.shippingCity}, ${state.receipt.shippingState}`}
                </p>
                {(() => {
                  const estimate = computeEstimatedDeliveryRange({
                    items: state.receipt.items,
                    shippingTier: state.receipt.shippingTier || 'STANDARD',
                    orderDate: state.receipt.paidAt || state.receipt.createdAt || new Date(),
                  });
                  return (
                    <div className="mt-2 space-y-1">
                      <div
                        data-testid="estimated-delivery-banner"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#E8F3EC] text-[#1B4332] border border-[#B7D7C2] text-xs font-semibold"
                      >
                        <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{estimate.label}</span>
                      </div>
                      <p className="text-[11px] text-[#2B201D]/65">
                        Estimated (not guaranteed); excludes US holidays
                      </p>
                    </div>
                  );
                })()}
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                <div className="space-y-3">
                  <h2 className="text-[11px] font-semibold uppercase tracking-widest text-[#3B2A22]">
                    Order Summary
                  </h2>
                  <div className="divide-y divide-[#E9DEC4]/70 border border-[#E9DEC4] rounded-2xl overflow-hidden bg-[#FDFBF9]/50">
                    {(state.receipt.items || []).map((item, idx) => (
                      <div key={`${item.sku}-${idx}`} className="p-4 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#2B201D]">{item.title}</p>
                          <p className="text-[11px] text-[#2B201D]/65 mt-0.5">
                            {item.variantLabel} · Qty {item.quantity}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-[#2B201D] whitespace-nowrap">
                          {formatCents(item.lineTotalCents)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#FDFBF9] border border-[#E9DEC4] rounded-2xl p-4 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#2B201D]/75">
                    <span>Subtotal</span>
                    <span>{formatCents(state.receipt.subtotalCents)}</span>
                  </div>
                  <div className="flex justify-between text-[#2B201D]/75">
                    <span>Shipping</span>
                    <span>
                      {state.receipt.shippingCents === 0
                        ? 'FREE'
                        : formatCents(state.receipt.shippingCents)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#2B201D]/75">
                    <span>Tax</span>
                    <span>{formatCents(state.receipt.taxCents)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#E9DEC4] text-sm font-semibold text-[#2B201D]">
                    <span>Total Paid</span>
                    <span className="text-[#B8725C]">
                      {formatCents(state.receipt.grandTotalCents)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <Link
                    to="/browse"
                    className="px-5 py-2.5 rounded-full border border-[#D4C3B0] text-xs font-semibold text-[#3B2A22] hover:bg-[#F5EFE6]"
                  >
                    Continue Shopping
                  </Link>
                  <Link
                    to="/order/lookup"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#B8725C] hover:bg-[#9A533E] text-white text-xs font-semibold uppercase tracking-wider"
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>Track Your Order</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          )}

          {(state.phase === 'expired' || state.phase === 'delayed' || state.phase === 'not_found' || state.phase === 'missing') && (
            <div className="bg-white rounded-3xl border border-[#E9DEC4] shadow-sm p-10 text-center space-y-4">
              <AlertCircle className="w-10 h-10 text-[#B8725C] mx-auto" />
              <h1 className="text-2xl font-serif text-[#B8725C]">
                {state.phase === 'expired'
                  ? 'Receipt link expired'
                  : state.phase === 'delayed'
                  ? 'Your payment is being processed'
                  : 'Order receipt not found'}
              </h1>
              <p className="text-xs text-[#2B201D]/75 max-w-md mx-auto leading-relaxed">
                {state.phase === 'expired'
                  ? 'For your privacy, instant checkout receipt links expire after 24 hours. You can view your order status anytime via Order Lookup.'
                  : state.phase === 'delayed'
                  ? 'Your confirmation email is on its way from orders@triyadesigns.com. You can also check your status using Order Lookup.'
                  : 'We could not locate a receipt for this link. Please check your confirmation email or use Order Lookup.'}
              </p>
              <div className="pt-2">
                <Link
                  to="/order/lookup"
                  className="inline-flex items-center gap-1.5 px-6 py-3 rounded-full bg-[#B8725C] hover:bg-[#9A533E] text-white text-xs font-semibold uppercase tracking-wider"
                >
                  <span>Go to Order Lookup</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>

      <RetailFooter />
    </div>
  );
}

export default OrderSuccess;
