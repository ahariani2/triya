import { useState, useEffect, useMemo } from 'react';
import {
  Package,
  Truck,
  CheckCircle2,
  Clock,
  MessageSquare,
  Mail,
  MapPin,
  RotateCcw,
  Check,
  AlertCircle,
  ExternalLink,
  Copy,
  ChevronDown,
  ChevronUp,
  Printer,
  Gift,
  X,
  Building2,
} from 'lucide-react';
import PrototypeBar from '../components/prototype/PrototypeBar';
import B2BQuoteToPayTab from '../components/prototype/B2BQuoteToPayTab';
import { formatCents } from '../data/prototypeCatalog';
import {
  getOrders,
  updateOrderStatus,
  PROTOTYPE_UPDATED_EVENT,
} from '../utils/prototypeStore';

const FILTER_TABS = [
  { id: 'to_pack', label: 'To Pack' },
  { id: 'shipped', label: 'Shipped' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'refunded', label: 'Refunded' },
  { id: 'all', label: 'All' },
];

function getOrderDisplayStatus(order) {
  if (!order) {
    return {
      key: 'unfulfilled',
      label: 'New — Ready to Pack',
      badgeClass: 'bg-[#FBEAE5] text-[#8F3D29] border border-[#E5B8AA]',
    };
  }
  if (order.paymentStatus === 'refunded' || order.status === 'refunded') {
    return {
      key: 'refunded',
      label: 'Refunded',
      badgeClass: 'bg-red-50 text-red-700 border border-red-200',
    };
  }
  switch (order.fulfillmentStatus) {
    case 'processing':
      return {
        key: 'processing',
        label: 'Packing',
        badgeClass: 'bg-[#F5EFE6] text-[#9A533E] border border-[#B8725C]/40',
      };
    case 'shipped':
      return {
        key: 'shipped',
        label: 'Shipped',
        badgeClass: 'bg-sky-50 text-sky-800 border border-sky-200',
      };
    case 'delivered':
      return {
        key: 'delivered',
        label: 'Delivered',
        badgeClass: 'bg-[#E8F3EC] text-[#1B4332] border border-[#B7D7C2]',
      };
    case 'unfulfilled':
    default:
      return {
        key: 'unfulfilled',
        label: 'New — Ready to Pack',
        badgeClass: 'bg-[#FBEAE5] text-[#8F3D29] border border-[#E5B8AA]',
      };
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

function formatDateTime(isoString) {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

function buildItemSummary(items) {
  if (!Array.isArray(items) || items.length === 0) return 'No items';
  const first = items[0];
  const shortTitle = (first.title || '').split('|')[0].trim();
  const base = `${shortTitle} ×${first.quantity}`;
  if (items.length === 1) return base;
  return `${base} + ${items.length - 1} more`;
}

function AdminOrdersPrototype() {
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState('orders');
  const [orders, setOrders] = useState(() => getOrders());
  const [activeFilter, setActiveFilter] = useState('to_pack');
  const [selectedOrderId, setSelectedOrderId] = useState(() => {
    const initial = getOrders();
    const firstActive = initial.find(
      (o) =>
        o.paymentStatus === 'paid' &&
        (o.fulfillmentStatus === 'unfulfilled' || o.fulfillmentStatus === 'processing')
    );
    return (firstActive || initial[0])?.orderId || null;
  });

  // Inline Ship Order form state
  const [showInlineShipForm, setShowInlineShipForm] = useState(false);
  const [carrier, setCarrier] = useState('USPS');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [packingNote, setPackingNote] = useState('');
  const [shipError, setShipError] = useState('');

  // Packer utilities state
  const [packedChecks, setPackedChecks] = useState({});
  const [copiedAddressFor, setCopiedAddressFor] = useState(null);
  const [copiedTrackingFor, setCopiedTrackingFor] = useState(null);

  // Accordion & Refund footer state
  const [isActivityOpen, setIsActivityOpen] = useState(false);
  const [confirmingRefundFor, setConfirmingRefundFor] = useState(null);

  // Printable Packing Slip modal state (normal vs. gift mode hiding prices)
  const [isPackingSlipOpen, setIsPackingSlipOpen] = useState(false);
  const [isGiftSlipMode, setIsGiftSlipMode] = useState(false);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    const syncOrders = () => {
      const latest = getOrders();
      setOrders(latest);
      setSelectedOrderId((prevId) => {
        if (prevId && latest.some((o) => o.orderId === prevId)) {
          return prevId;
        }
        return latest.length > 0 ? latest[0].orderId : null;
      });
    };

    window.addEventListener(PROTOTYPE_UPDATED_EVENT, syncOrders);
    window.addEventListener('storage', syncOrders);
    return () => {
      window.removeEventListener(PROTOTYPE_UPDATED_EVENT, syncOrders);
      window.removeEventListener('storage', syncOrders);
    };
  }, []);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? '' : current));
    }, 4000);
  };

  // Queue counts & quiet Net Paid Revenue
  const metrics = useMemo(() => {
    const paidOrders = orders.filter(
      (o) => o.paymentStatus === 'paid' && o.status !== 'refunded'
    );
    const toPack = paidOrders.filter(
      (o) => o.fulfillmentStatus === 'unfulfilled' || o.fulfillmentStatus === 'processing'
    ).length;
    const packing = paidOrders.filter((o) => o.fulfillmentStatus === 'processing').length;
    const shipped = paidOrders.filter((o) => o.fulfillmentStatus === 'shipped').length;
    const delivered = paidOrders.filter((o) => o.fulfillmentStatus === 'delivered').length;
    const refunded = orders.filter(
      (o) => o.paymentStatus === 'refunded' || o.status === 'refunded'
    ).length;
    const netPaidRevenueCents = paidOrders.reduce(
      (sum, o) => sum + (o.grandTotalCents || 0),
      0
    );

    return {
      toPack,
      packing,
      shipped,
      delivered,
      refunded,
      all: orders.length,
      netPaidRevenueCents,
    };
  }, [orders]);

  const filterCounts = useMemo(
    () => ({
      to_pack: metrics.toPack,
      shipped: metrics.shipped,
      delivered: metrics.delivered,
      refunded: metrics.refunded,
      all: metrics.all,
    }),
    [metrics]
  );

  const filteredOrders = useMemo(() => {
    if (activeFilter === 'all') return orders;
    if (activeFilter === 'to_pack') {
      return orders.filter(
        (o) =>
          o.paymentStatus === 'paid' &&
          o.status !== 'refunded' &&
          (o.fulfillmentStatus === 'unfulfilled' || o.fulfillmentStatus === 'processing')
      );
    }
    if (activeFilter === 'processing') {
      return orders.filter(
        (o) =>
          o.paymentStatus === 'paid' &&
          o.status !== 'refunded' &&
          o.fulfillmentStatus === 'processing'
      );
    }
    if (activeFilter === 'shipped') {
      return orders.filter(
        (o) =>
          o.paymentStatus === 'paid' &&
          o.status !== 'refunded' &&
          o.fulfillmentStatus === 'shipped'
      );
    }
    if (activeFilter === 'delivered') {
      return orders.filter(
        (o) =>
          o.paymentStatus === 'paid' &&
          o.status !== 'refunded' &&
          o.fulfillmentStatus === 'delivered'
      );
    }
    if (activeFilter === 'refunded') {
      return orders.filter(
        (o) => o.paymentStatus === 'refunded' || o.status === 'refunded'
      );
    }
    return orders;
  }, [orders, activeFilter]);

  const selectedOrder = useMemo(() => {
    return (
      filteredOrders.find((o) => o.orderId === selectedOrderId) ||
      filteredOrders[0] ||
      null
    );
  }, [filteredOrders, selectedOrderId]);

  const resetDetailUiState = () => {
    setShowInlineShipForm(false);
    setShipError('');
    setConfirmingRefundFor(null);
    setTrackingNumber('');
    setPackingNote('');
    setCarrier('USPS');
    setIsActivityOpen(false);
  };

  const handleSelectOrder = (orderId) => {
    setSelectedOrderId(orderId);
    resetDetailUiState();
  };

  const handleSelectFilter = (filterKey) => {
    setActiveFilter(filterKey);
    resetDetailUiState();
  };

  const handleMarkProcessing = (orderId) => {
    updateOrderStatus(orderId, 'mark_processing');
    showToast(`Started packing ${orderId}.`);
  };

  const handleShipSubmit = (e) => {
    e.preventDefault();
    if (!selectedOrder) return;
    if (!trackingNumber.trim()) {
      setShipError('Please enter a tracking number before marking shipped.');
      return;
    }
    try {
      updateOrderStatus(selectedOrder.orderId, 'mark_shipped', {
        carrier,
        trackingNumber: trackingNumber.trim(),
        note: packingNote.trim(),
      });
      setShowInlineShipForm(false);
      setTrackingNumber('');
      setPackingNote('');
      setShipError('');
      showToast(`Tracking saved — email sent to ${selectedOrder.customerEmail}`);
    } catch (err) {
      setShipError(err.message || 'Unable to save tracking.');
    }
  };

  const handleMarkDelivered = (orderId) => {
    updateOrderStatus(orderId, 'mark_delivered');
    showToast(`Order ${orderId} marked Delivered.`);
  };

  const handleConfirmRefund = (orderId) => {
    updateOrderStatus(orderId, 'simulate_refund');
    setConfirmingRefundFor(null);
    showToast(`Refund issued for ${orderId}.`);
  };

  const handleFillSampleTracking = () => {
    const sampleByCarrier = {
      USPS: '9400111899223847592014',
      UPS: '1Z999AA10123456784',
      FedEx: '7489012948102938',
      DHL: '4829103847',
    };
    setTrackingNumber(sampleByCarrier[carrier] || '9400111899223847592014');
    setShipError('');
  };

  const handleCopyAddress = (order) => {
    if (!order?.shippingAddress) return;
    const addr = order.shippingAddress;
    const lines = [
      order.customerName,
      addr.line1,
      addr.line2 || null,
      `${addr.city}, ${addr.state} ${addr.postalCode}`,
    ].filter(Boolean);
    const formatted = lines.join('\n');
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(formatted).catch(() => {});
    }
    setCopiedAddressFor(order.orderId);
    setTimeout(() => {
      setCopiedAddressFor((curr) => (curr === order.orderId ? null : curr));
    }, 2000);
  };

  const handleCopyTracking = (order) => {
    const num = order?.trackingInfo?.trackingNumber;
    if (!num) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(num).catch(() => {});
    }
    setCopiedTrackingFor(order.orderId);
    setTimeout(() => {
      setCopiedTrackingFor((curr) => (curr === order.orderId ? null : curr));
    }, 2000);
  };

  const toggleItemPacked = (orderId, lineKey) => {
    const key = `${orderId}::${lineKey}`;
    setPackedChecks((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const selectedStatus = getOrderDisplayStatus(selectedOrder);
  const packedCountForSelected = selectedOrder
    ? selectedOrder.items.filter(
        (item) => packedChecks[`${selectedOrder.orderId}::${item.lineKey}`]
      ).length
    : 0;

  return (
    <div className="min-h-screen bg-[#FDFBF9] text-[#2B201D] flex flex-col">
      <PrototypeBar />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#2B201D] text-[#FDFBF9] px-4 py-3 rounded-2xl shadow-xl border border-[#B8725C]/40 flex items-center gap-2.5 text-xs font-medium">
          <Check className="w-4 h-4 text-[#98A895] flex-shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Studio Header with Quiet Revenue Summary */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E9DEC4] pb-5">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9A533E]">
              Triya Designs Studio
            </span>
            <h1 className="text-2xl sm:text-3xl font-serif font-light text-[#B8725C] tracking-wide mt-1">
              Trisha&apos;s Order Fulfillment
            </h1>
            <p className="text-xs text-[#2B201D]/75 mt-1">
              Check custom notes, pack orders, and add tracking numbers in one place.
            </p>
          </div>

          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white border border-[#E9DEC4] shadow-2xs self-start sm:self-auto">
            <span className="text-[11px] text-[#2B201D]/65 font-medium">
              Net Paid Revenue
            </span>
            <span className="font-serif font-bold text-base text-[#1B4332]">
              {formatCents(metrics.netPaidRevenueCents)}
            </span>
          </div>
        </header>

        {/* Primary Admin Workspace Tabs */}
        <nav
          aria-label="Admin workspace sections"
          className="inline-flex items-center gap-1.5 p-1 rounded-full bg-[#F5EFE6] border border-[#E9DEC4]"
        >
          <button
            type="button"
            onClick={() => setActiveWorkspaceTab('orders')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
              activeWorkspaceTab === 'orders'
                ? 'bg-white text-[#2B201D] shadow-2xs'
                : 'text-[#3B2A22]/75 hover:text-[#2B201D]'
            }`}
          >
            <Package className="w-3.5 h-3.5 text-[#B8725C]" />
            <span>Order Fulfillment</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-[#FBEAE5] text-[#8F3D29]">
              {metrics.toPack}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveWorkspaceTab('b2b_quote_to_pay')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
              activeWorkspaceTab === 'b2b_quote_to_pay'
                ? 'bg-white text-[#2B201D] shadow-2xs'
                : 'text-[#3B2A22]/75 hover:text-[#2B201D]'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-[#1B4332]" />
            <span>B2B Quote-to-Pay</span>
          </button>
        </nav>

        {activeWorkspaceTab === 'b2b_quote_to_pay' ? (
          <B2BQuoteToPayTab
            onShowToast={showToast}
            onOrderConverted={(newOrderId) => {
              setActiveWorkspaceTab('orders');
              setActiveFilter('to_pack');
              setSelectedOrderId(newOrderId);
              resetDetailUiState();
            }}
          />
        ) : (
          <>
        {/* Streamlined Clickable Queue Shortcuts */}
        <section className="grid grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => handleSelectFilter('to_pack')}
            className={`text-left p-4 rounded-2xl border transition-all ${
              activeFilter === 'to_pack'
                ? 'bg-white border-[#B8725C] ring-1 ring-[#B8725C]/25 shadow-sm'
                : 'bg-white/80 hover:bg-white border-[#E9DEC4]'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-[#3B2A22]/75 font-medium">
              <span>To Pack</span>
              <Clock className="w-4 h-4 text-[#8F3D29]" />
            </div>
            <p className="font-serif text-2xl sm:text-3xl text-[#2B201D] mt-1.5">
              {metrics.toPack}
            </p>
            <p className="text-[11px] text-[#2B201D]/55 mt-0.5 hidden sm:block">
              New &amp; active packing queue
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleSelectFilter('processing')}
            className={`text-left p-4 rounded-2xl border transition-all ${
              activeFilter === 'processing'
                ? 'bg-white border-[#B8725C] ring-1 ring-[#B8725C]/25 shadow-sm'
                : 'bg-white/80 hover:bg-white border-[#E9DEC4]'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-[#3B2A22]/75 font-medium">
              <span>Packing</span>
              <Package className="w-4 h-4 text-[#B8725C]" />
            </div>
            <p className="font-serif text-2xl sm:text-3xl text-[#2B201D] mt-1.5">
              {metrics.packing}
            </p>
            <p className="text-[11px] text-[#2B201D]/55 mt-0.5 hidden sm:block">
              Currently on the workbench
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleSelectFilter('shipped')}
            className={`text-left p-4 rounded-2xl border transition-all ${
              activeFilter === 'shipped'
                ? 'bg-white border-[#B8725C] ring-1 ring-[#B8725C]/25 shadow-sm'
                : 'bg-white/80 hover:bg-white border-[#E9DEC4]'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-[#3B2A22]/75 font-medium">
              <span>Shipped</span>
              <Truck className="w-4 h-4 text-sky-700" />
            </div>
            <p className="font-serif text-2xl sm:text-3xl text-[#2B201D] mt-1.5">
              {metrics.shipped}
            </p>
            <p className="text-[11px] text-[#2B201D]/55 mt-0.5 hidden sm:block">
              Out with carrier
            </p>
          </button>
        </section>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectFilter(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-[#B8725C] text-white border border-[#B8725C]'
                    : 'bg-white text-[#2B201D] border border-[#E9DEC4] hover:bg-[#F4ECE1]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-[#F5EFE6] text-[#3B2A22]'
                  }`}
                >
                  {filterCounts[tab.id] ?? 0}
                </span>
              </button>
            );
          })}
          {activeFilter === 'processing' && (
            <span className="text-[11px] text-[#9A533E] font-medium pl-2 whitespace-nowrap">
              Filtered: Packing only
            </span>
          )}
        </div>

        {/* Master-Detail Order Workspace */}
        {filteredOrders.length === 0 ? (
          <div className="bg-white border border-[#E9DEC4] rounded-3xl p-12 text-center">
            <Package className="w-10 h-10 text-[#B8725C]/60 mx-auto mb-3" />
            <h2 className="font-serif text-lg text-[#B8725C]">
              Nothing waiting in this view
            </h2>
            <p className="text-xs text-[#2B201D]/65 mt-1">
              {activeFilter === 'to_pack' || activeFilter === 'processing'
                ? 'You are all caught up on packing! Check Shipped or All to view past orders.'
                : 'Switch tabs or place a test order from the Storefront.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left List: Packer-First Cards */}
            <div className="lg:col-span-5 space-y-3">
              {filteredOrders.map((order) => {
                const isSelected = selectedOrder?.orderId === order.orderId;
                const statusInfo = getOrderDisplayStatus(order);
                const firstPersonalizedItem = order.items.find(
                  (item) => Boolean(item.personalizationNote)
                );

                return (
                  <button
                    key={order.orderId}
                    type="button"
                    onClick={() => handleSelectOrder(order.orderId)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all ${
                      isSelected
                        ? 'bg-white border-[#B8725C] shadow-md ring-1 ring-[#B8725C]/25'
                        : 'bg-white/85 hover:bg-white border-[#E9DEC4]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm sm:text-base font-semibold text-[#2B201D]">
                        {order.customerName}
                      </p>
                      <span
                        className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap ${statusInfo.badgeClass}`}
                      >
                        {statusInfo.label}
                      </span>
                    </div>

                    <p className="text-xs text-[#2B201D]/80 mt-1.5 line-clamp-1">
                      {buildItemSummary(order.items)}
                    </p>

                    {firstPersonalizedItem && (
                      <div className="mt-2.5 px-2.5 py-1.5 rounded-lg bg-[#FBEAE5]/85 border border-[#E5B8AA] text-[11px] text-[#8F3D29] flex items-center gap-1.5">
                        <MessageSquare className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate font-medium">
                          Note: “{firstPersonalizedItem.personalizationNote}”
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px] text-[#2B201D]/55 mt-3 pt-2.5 border-t border-[#E9DEC4]/50">
                      <span className="font-mono">
                        {order.orderId} · {formatDateTime(order.createdAt)}
                      </span>
                      <span className="font-semibold text-[#2B201D]/80">
                        {formatCents(order.grandTotalCents)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Detail Panel */}
            {selectedOrder && (
              <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E9DEC4] shadow-sm overflow-hidden">
                {/* Clean Detail Header */}
                <div className="px-6 py-5 bg-[#F4ECE1]/45 border-b border-[#E9DEC4] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-lg sm:text-xl font-serif text-[#2B201D]">
                        {selectedOrder.customerName}
                      </h2>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${selectedStatus.badgeClass}`}
                      >
                        {selectedStatus.label}
                      </span>
                    </div>
                    <p className="text-xs text-[#2B201D]/60 mt-0.5 font-mono">
                      {selectedOrder.orderId} · {formatDateTime(selectedOrder.createdAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsGiftSlipMode(Boolean(selectedOrder.gift));
                      setIsPackingSlipOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#FDFBF9] border border-[#D4C3B0] text-[#3B2A22] text-xs font-semibold transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#B8725C]" />
                    <span>Packing Slip</span>
                  </button>
                </div>

                <div className="p-6 space-y-6">
                  {/* Pinned "Next Step" Action Card at TOP */}
                  {selectedStatus.key === 'unfulfilled' && (
                    <div className="p-5 rounded-2xl bg-[#F5EFE6] border border-[#D4C3B0] space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-widest text-[#9A533E]">
                            Next Step
                          </span>
                          <p className="text-sm font-semibold text-[#2B201D] mt-0.5">
                            Ready to start packing?
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleMarkProcessing(selectedOrder.orderId)}
                            className="px-5 py-2.5 rounded-full bg-[#B8725C] hover:bg-[#9A533E] text-white text-xs font-semibold uppercase tracking-wider shadow-xs transition-colors whitespace-nowrap"
                          >
                            Start Packing
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowInlineShipForm((prev) => !prev)}
                            className="px-3.5 py-2.5 rounded-full bg-white hover:bg-[#FDFBF9] border border-[#D4C3B0] text-[#3B2A22] text-xs font-medium transition-colors whitespace-nowrap"
                          >
                            {showInlineShipForm
                              ? 'Hide tracking form'
                              : 'Already packed? Enter tracking'}
                          </button>
                        </div>
                      </div>

                      {showInlineShipForm && (
                        <form
                          onSubmit={handleShipSubmit}
                          className="pt-4 border-t border-[#D4C3B0]/70 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-[#2B201D]">
                              Enter shipping tracking
                            </span>
                            <button
                              type="button"
                              onClick={handleFillSampleTracking}
                              className="text-[11px] font-semibold text-[#9A533E] hover:underline"
                            >
                              Fill sample tracking
                            </button>
                          </div>

                          {shipError && (
                            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 flex-shrink-0" />
                              <span>{shipError}</span>
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <select
                              value={carrier}
                              onChange={(e) => setCarrier(e.target.value)}
                              aria-label="Carrier"
                              className="px-3 py-2.5 rounded-xl bg-white border border-[#D4C3B0] text-xs text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                            >
                              <option value="USPS">USPS</option>
                              <option value="UPS">UPS</option>
                              <option value="FedEx">FedEx</option>
                              <option value="DHL">DHL</option>
                            </select>

                            <input
                              type="text"
                              required
                              placeholder="Tracking number"
                              value={trackingNumber}
                              onChange={(e) => {
                                setTrackingNumber(e.target.value);
                                if (shipError) setShipError('');
                              }}
                              className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#D4C3B0] text-xs font-mono text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                            />
                          </div>

                          <div className="flex flex-col sm:flex-row gap-2.5">
                            <input
                              type="text"
                              placeholder="Optional note (e.g., fragile sticker applied)"
                              value={packingNote}
                              onChange={(e) => setPackingNote(e.target.value)}
                              className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-[#D4C3B0] text-xs text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                            />
                            <button
                              type="submit"
                              className="px-5 py-2.5 rounded-full bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-semibold uppercase tracking-wider transition-colors whitespace-nowrap"
                            >
                              Save Tracking &amp; Mark Shipped
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}

                  {selectedStatus.key === 'processing' && (
                    <form
                      onSubmit={handleShipSubmit}
                      className="p-5 rounded-2xl bg-[#F5EFE6] border border-[#D4C3B0] space-y-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-widest text-[#9A533E]">
                            Next Step · Ship Order
                          </span>
                          <p className="text-xs text-[#2B201D]/75 mt-0.5">
                            Add carrier tracking to send the shipping email to{' '}
                            <span className="font-medium text-[#2B201D]">
                              {selectedOrder.customerName}
                            </span>
                            .
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleFillSampleTracking}
                          className="text-[11px] font-semibold text-[#9A533E] hover:underline whitespace-nowrap"
                        >
                          Fill sample tracking
                        </button>
                      </div>

                      {shipError && (
                        <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 flex-shrink-0" />
                          <span>{shipError}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#3B2A22] mb-1">
                            Carrier
                          </label>
                          <select
                            value={carrier}
                            onChange={(e) => setCarrier(e.target.value)}
                            className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#D4C3B0] text-xs text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                          >
                            <option value="USPS">USPS</option>
                            <option value="UPS">UPS</option>
                            <option value="FedEx">FedEx</option>
                            <option value="DHL">DHL</option>
                          </select>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#3B2A22] mb-1">
                            Tracking Number
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g., 9400111899223847561209"
                            value={trackingNumber}
                            onChange={(e) => {
                              setTrackingNumber(e.target.value);
                              if (shipError) setShipError('');
                            }}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D4C3B0] text-xs font-mono text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <input
                          type="text"
                          placeholder="Optional packing note"
                          value={packingNote}
                          onChange={(e) => setPackingNote(e.target.value)}
                          className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-[#D4C3B0] text-xs text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                        />
                        <button
                          type="submit"
                          className="px-5 py-2.5 rounded-full bg-[#B8725C] hover:bg-[#9A533E] text-white text-xs font-semibold uppercase tracking-wider shadow-xs transition-colors whitespace-nowrap"
                        >
                          Save Tracking &amp; Mark Shipped
                        </button>
                      </div>
                    </form>
                  )}

                  {(selectedStatus.key === 'shipped' ||
                    selectedStatus.key === 'delivered') &&
                    selectedOrder.trackingInfo && (
                      <div className="p-4 rounded-2xl bg-sky-50/75 border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-sky-800 flex items-center gap-1.5">
                            <Truck className="w-3.5 h-3.5" />
                            <span>
                              Shipped via {selectedOrder.trackingInfo.carrier}
                            </span>
                          </span>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            <a
                              href={getCarrierTrackingUrl(
                                selectedOrder.trackingInfo.carrier,
                                selectedOrder.trackingInfo.trackingNumber
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono text-xs font-semibold text-[#2B201D] hover:text-[#B8725C] underline underline-offset-2 inline-flex items-center gap-1"
                            >
                              <span>{selectedOrder.trackingInfo.trackingNumber}</span>
                              <ExternalLink className="w-3 h-3 text-sky-700" />
                            </a>

                            <button
                              type="button"
                              onClick={() => handleCopyTracking(selectedOrder)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-[10px] font-semibold text-sky-900"
                            >
                              {copiedTrackingFor === selectedOrder.orderId ? (
                                <>
                                  <Check className="w-2.5 h-2.5 text-[#1B4332]" />
                                  <span>Copied!</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-2.5 h-2.5" />
                                  <span>Copy Tracking</span>
                                </>
                              )}
                            </button>
                          </div>
                          {selectedOrder.trackingInfo.note && (
                            <p className="text-xs text-[#2B201D]/70 mt-1">
                              Note: {selectedOrder.trackingInfo.note}
                            </p>
                          )}
                        </div>

                        {selectedStatus.key === 'shipped' && (
                          <button
                            type="button"
                            onClick={() => handleMarkDelivered(selectedOrder.orderId)}
                            className="px-4 py-2 rounded-full bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-semibold uppercase tracking-wider transition-colors whitespace-nowrap inline-flex items-center gap-1.5 self-start sm:self-center"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Delivered</span>
                          </button>
                        )}
                      </div>
                    )}

                  {selectedStatus.key === 'refunded' && (
                    <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
                      This order has been refunded ({formatCents(selectedOrder.grandTotalCents)}). No further packing action is needed.
                    </div>
                  )}

                  {/* Customer & Ship To (with 1-click Copy Address) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-[#FDFBF9] border border-[#E9DEC4]">
                      <span className="text-[10px] font-semibold uppercase tracking-widest text-[#3B2A22]/75">
                        Customer Contact
                      </span>
                      <p className="text-sm font-semibold text-[#2B201D] mt-1">
                        {selectedOrder.customerName}
                      </p>
                      <p className="text-xs text-[#2B201D]/75 mt-1 flex items-center gap-1.5 break-all">
                        <Mail className="w-3.5 h-3.5 text-[#B8725C] flex-shrink-0" />
                        <span>{selectedOrder.customerEmail}</span>
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#FDFBF9] border border-[#E9DEC4]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-widest text-[#3B2A22]/75 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#B8725C]" /> Ship To
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyAddress(selectedOrder)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-[#F5EFE6] border border-[#D4C3B0] text-[10px] font-semibold text-[#3B2A22] transition-colors"
                        >
                          {copiedAddressFor === selectedOrder.orderId ? (
                            <>
                              <Check className="w-2.5 h-2.5 text-[#1B4332]" />
                              <span className="text-[#1B4332]">Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-2.5 h-2.5" />
                              <span>Copy Address</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-xs text-[#2B201D]/85 mt-1.5 leading-relaxed">
                        {selectedOrder.customerName}
                        <br />
                        {selectedOrder.shippingAddress.line1}
                        {selectedOrder.shippingAddress.line2
                          ? `, ${selectedOrder.shippingAddress.line2}`
                          : ''}
                        <br />
                        {selectedOrder.shippingAddress.city},{' '}
                        {selectedOrder.shippingAddress.state}{' '}
                        {selectedOrder.shippingAddress.postalCode}
                      </p>
                    </div>
                  </div>

                  {/* Items to Pack (with check-off checkboxes & bold personalization notes) */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-[#3B2A22]">
                        Items to Pack
                      </h3>
                      <span className="text-[11px] text-[#2B201D]/65 font-medium">
                        {packedCountForSelected} of {selectedOrder.items.length} checked off
                      </span>
                    </div>

                    <div className="space-y-3">
                      {selectedOrder.items.map((item) => {
                        const isChecked = Boolean(
                          packedChecks[`${selectedOrder.orderId}::${item.lineKey}`]
                        );
                        return (
                          <label
                            key={item.lineKey}
                            className={`block p-3.5 rounded-2xl border transition-colors cursor-pointer ${
                              isChecked
                                ? 'bg-[#E8F3EC]/45 border-[#B7D7C2]'
                                : 'bg-[#FDFBF9]/70 border-[#E9DEC4] hover:bg-white'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() =>
                                  toggleItemPacked(selectedOrder.orderId, item.lineKey)
                                }
                                className="mt-1 h-4 w-4 rounded border-[#D4C3B0] text-[#1B4332] focus:ring-[#B8725C] flex-shrink-0"
                              />
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                className="w-14 h-14 rounded-xl object-cover border border-[#E9DEC4] flex-shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2">
                                  <p
                                    className={`text-sm font-medium ${
                                      isChecked
                                        ? 'line-through text-[#2B201D]/55'
                                        : 'text-[#2B201D]'
                                    }`}
                                  >
                                    {item.title}
                                  </p>
                                  <span className="text-xs font-semibold text-[#2B201D] whitespace-nowrap">
                                    Qty {item.quantity}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-[#2B201D]/65">
                                  {item.variantLabel && <span>{item.variantLabel}</span>}
                                  <span>· {formatCents(item.lineTotalCents)}</span>
                                </div>

                                {item.personalizationNote && (
                                  <div className="mt-2.5 p-2.5 rounded-xl bg-[#FBEAE5] border border-[#E5B8AA] flex items-start gap-2">
                                    <MessageSquare className="w-3.5 h-3.5 text-[#8F3D29] flex-shrink-0 mt-0.5" />
                                    <p className="text-xs text-[#2B201D]">
                                      <span className="font-bold text-[#8F3D29] uppercase text-[10px] tracking-wider mr-1.5">
                                        Personalization:
                                      </span>
                                      <strong className="font-semibold">
                                        “{item.personalizationNote}”
                                      </strong>
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Collapsible Payment & Activity Accordion (collapsed by default) */}
                  <div className="border border-[#E9DEC4] rounded-2xl overflow-hidden bg-[#FDFBF9]">
                    <button
                      type="button"
                      onClick={() => setIsActivityOpen((prev) => !prev)}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-xs hover:bg-[#F4ECE1]/40 transition-colors"
                      aria-expanded={isActivityOpen}
                    >
                      <span className="font-semibold text-[#3B2A22]">
                        Payment &amp; Activity
                      </span>
                      <span className="inline-flex items-center gap-2 text-[#2B201D]/80 font-semibold">
                        <span>
                          {selectedOrder.paymentStatus === 'refunded'
                            ? `Refunded: ${formatCents(selectedOrder.grandTotalCents)}`
                            : `Total Paid: ${formatCents(selectedOrder.grandTotalCents)}`}
                        </span>
                        {isActivityOpen ? (
                          <ChevronUp className="w-4 h-4 text-[#B8725C]" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#B8725C]" />
                        )}
                      </span>
                    </button>

                    {isActivityOpen && (
                      <div className="px-4 pb-4 pt-2 border-t border-[#E9DEC4] bg-white space-y-5">
                        {/* Financial Breakdown */}
                        <div className="space-y-1.5 text-xs">
                          <div className="flex justify-between text-[#2B201D]/75">
                            <span>Subtotal</span>
                            <span>{formatCents(selectedOrder.subtotalCents)}</span>
                          </div>
                          <div className="flex justify-between text-[#2B201D]/75">
                            <span>Shipping</span>
                            <span>
                              {selectedOrder.shippingCents === 0
                                ? 'Free'
                                : formatCents(selectedOrder.shippingCents)}
                            </span>
                          </div>
                          <div className="flex justify-between text-[#2B201D]/75">
                            <span>Estimated Tax</span>
                            <span>{formatCents(selectedOrder.taxCents)}</span>
                          </div>
                          <div className="flex justify-between pt-2 border-t border-[#E9DEC4] font-semibold text-[#2B201D]">
                            <span>
                              {selectedOrder.paymentStatus === 'refunded'
                                ? 'Original Total (Refunded)'
                                : 'Total Paid'}
                            </span>
                            <span className="text-[#B8725C]">
                              {formatCents(selectedOrder.grandTotalCents)}
                            </span>
                          </div>
                        </div>

                        {/* Chronological Activity Timeline */}
                        <div>
                          <h4 className="text-[10px] font-semibold uppercase tracking-widest text-[#3B2A22]/75 mb-2.5">
                            Activity Timeline
                          </h4>
                          <div className="space-y-3 border-l-2 border-[#E9DEC4] ml-2 pl-4">
                            {(selectedOrder.fulfillmentEvents || []).map((evt) => (
                              <div key={evt.id} className="relative">
                                <span className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-[#B8725C] border-2 border-white" />
                                <p className="text-xs font-semibold text-[#2B201D]">
                                  {evt.label}
                                </p>
                                {evt.note && (
                                  <p className="text-[11px] text-[#2B201D]/70 mt-0.5">
                                    {evt.note}
                                  </p>
                                )}
                                <p className="text-[10px] text-[#2B201D]/45 mt-0.5">
                                  {formatDateTime(evt.timestamp)}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Quiet Footer Refund Action */}
                  {selectedOrder.paymentStatus === 'paid' && (
                    <div className="pt-2 border-t border-[#E9DEC4]/60 flex items-center justify-end">
                      {confirmingRefundFor === selectedOrder.orderId ? (
                        <div className="flex flex-wrap items-center gap-2 bg-red-50/70 px-3 py-1.5 rounded-full border border-red-200">
                          <span className="text-[11px] text-red-800 font-medium">
                            Refund {formatCents(selectedOrder.grandTotalCents)}?
                          </span>
                          <button
                            type="button"
                            onClick={() => handleConfirmRefund(selectedOrder.orderId)}
                            className="px-3 py-1 rounded-full bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold"
                          >
                            Confirm Refund
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingRefundFor(null)}
                            className="px-2.5 py-1 rounded-full text-[#2B201D]/70 hover:bg-white text-[11px] font-medium"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmingRefundFor(selectedOrder.orderId)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#2B201D]/55 hover:text-red-700 transition-colors"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Issue Refund</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
        {/* Printable Packing Slip Modal (Normal vs. Gift Mode) */}
        {isPackingSlipOpen && selectedOrder && (
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs overflow-y-auto"
            onClick={() => setIsPackingSlipOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Printable Packing Slip"
          >
            <div
              className="bg-white rounded-3xl border border-[#E9DEC4] shadow-2xl max-w-xl w-full overflow-hidden my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 bg-[#F4ECE1]/60 border-b border-[#E9DEC4] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[#3B2A22]">
                  <Printer className="w-4 h-4 text-[#B8725C]" />
                  <h3 className="font-serif text-lg text-[#B8725C]">Printable Packing Slip</h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsGiftSlipMode((prev) => !prev)}
                    aria-pressed={isGiftSlipMode}
                    data-testid="toggle-gift-mode"
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                      isGiftSlipMode
                        ? 'bg-[#B8725C] text-white border-[#B8725C]'
                        : 'bg-white text-[#3B2A22] border-[#D4C3B0] hover:bg-[#FDFBF9]'
                    }`}
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>{isGiftSlipMode ? 'Gift Mode: ON (Prices Hidden)' : 'Gift Mode'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPackingSlipOpen(false)}
                    className="p-1.5 rounded-full bg-white hover:bg-[#FDFBF9] text-[#2B201D]/60 border border-[#E9DEC4]"
                    aria-label="Close packing slip"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-6 space-y-5 text-xs text-[#2B201D]" data-testid="packing-slip-sheet">
                <div className="flex items-start justify-between border-b border-[#E9DEC4] pb-4">
                  <div>
                    <p className="font-serif text-base text-[#B8725C]">Triya Designs</p>
                    <p className="text-[11px] text-[#2B201D]/65">Handcrafted Party &amp; Event Decor</p>
                  </div>
                  <div className="text-right font-mono text-[11px]">
                    <p className="font-semibold">{selectedOrder.orderId}</p>
                    <p className="text-[#2B201D]/65">{formatDateTime(selectedOrder.createdAt)}</p>
                  </div>
                </div>

                {isGiftSlipMode && (
                  <div
                    data-testid="gift-slip-banner"
                    className="p-3.5 rounded-2xl bg-[#F5EFE6] border border-[#D4C3B0] flex items-start gap-2.5"
                  >
                    <Gift className="w-4 h-4 text-[#B8725C] flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#3B2A22]">Gift Order — Prices Hidden</p>
                      <p className="text-[11px] text-[#2B201D]/75 mt-0.5">
                        {selectedOrder.gift?.message || 'Enjoy your handcrafted gift from Triya Designs!'}
                      </p>
                    </div>
                  </div>
                )}

                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#9A533E] mb-1">
                    Ship To
                  </p>
                  <p className="font-semibold">{selectedOrder.customerName}</p>
                  <p>{selectedOrder.shippingAddress?.line1}</p>
                  {selectedOrder.shippingAddress?.line2 && <p>{selectedOrder.shippingAddress.line2}</p>}
                  <p>
                    {selectedOrder.shippingAddress?.city}, {selectedOrder.shippingAddress?.state}{' '}
                    {selectedOrder.shippingAddress?.postalCode}
                  </p>
                </div>

                <div className="border-t border-[#E9DEC4] pt-4 space-y-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#9A533E]">
                    Items Included
                  </p>
                  {selectedOrder.items.map((item) => (
                    <div
                      key={item.lineKey}
                      className="flex items-start justify-between gap-3 py-1.5 border-b border-[#E9DEC4]/50 last:border-b-0"
                    >
                      <div>
                        <p className="font-semibold text-[#2B201D]">
                          {item.quantity}× {item.title}
                        </p>
                        {item.variantLabel && (
                          <p className="text-[11px] text-[#2B201D]/65">{item.variantLabel}</p>
                        )}
                        {item.personalizationNote && (
                          <p className="text-[11px] text-[#8F3D29] mt-0.5">
                            Note: “{item.personalizationNote}”
                          </p>
                        )}
                      </div>
                      {!isGiftSlipMode && (
                        <span className="font-semibold whitespace-nowrap" data-testid="packing-slip-item-price">
                          {formatCents(item.lineTotalCents)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                {!isGiftSlipMode && (
                  <div
                    data-testid="packing-slip-totals"
                    className="bg-[#FDFBF9] border border-[#E9DEC4] rounded-2xl p-4 space-y-1.5"
                  >
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>{formatCents(selectedOrder.subtotalCents)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Shipping</span>
                      <span>
                        {selectedOrder.shippingCents === 0
                          ? 'FREE'
                          : formatCents(selectedOrder.shippingCents)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tax</span>
                      <span>{formatCents(selectedOrder.taxCents)}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-[#E9DEC4] font-bold text-[#B8725C]">
                      <span>Total Paid</span>
                      <span>{formatCents(selectedOrder.grandTotalCents)}</span>
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-5 py-2.5 rounded-full bg-[#B8725C] hover:bg-[#9A533E] text-white text-xs font-semibold uppercase tracking-wider"
                  >
                    Print Slip
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
          </>
        )}
      </main>
    </div>
  );
}

export default AdminOrdersPrototype;
