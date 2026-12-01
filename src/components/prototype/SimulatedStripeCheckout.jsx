import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Lock,
  CreditCard,
  CheckCircle2,
  UserCheck,
  Mail,
  MapPin,
  ArrowRight,
  Loader2,
  X,
  LifeBuoy,
} from 'lucide-react';
import { formatCents } from '../../data/prototypeCatalog';
import { createSimulatedOrder, clearCart } from '../../utils/prototypeStore';
import SupportIssueModal from './SupportIssueModal';

const INITIAL_FORM = {
  email: '',
  fullName: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
};

const DEMO_CUSTOMER = {
  email: 'priya.nair@example.com',
  fullName: 'Priya Nair',
  line1: '412 Maple Ridge Ave',
  line2: 'Apt 2A',
  city: 'Seattle',
  state: 'WA',
  postalCode: '98101',
};

function SimulatedStripeCheckout({ isOpen, onClose, cart, totals }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [isSupportOpen, setIsSupportOpen] = useState(false);

  if (!isOpen) return null;

  const handleCloseModal = () => {
    setError('');
    setIsProcessing(false);
    setConfirmedOrder(null);
    setIsSupportOpen(false);
    onClose();
  };

  const handleFieldChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (error) setError('');
  };

  const handleFillDemo = () => {
    setForm(DEMO_CUSTOMER);
    setError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.email.trim() || !form.fullName.trim() || !form.line1.trim() || !form.city.trim() || !form.state.trim() || !form.postalCode.trim()) {
      setError('Please complete your email and shipping address before paying.');
      return;
    }

    setIsProcessing(true);
    setError('');

    setTimeout(() => {
      try {
        const order = createSimulatedOrder({
          customerName: form.fullName,
          customerEmail: form.email,
          shippingAddress: {
            line1: form.line1,
            line2: form.line2,
            city: form.city,
            state: form.state,
            postalCode: form.postalCode,
            country: 'US',
          },
          cart,
        });
        clearCart();
        setConfirmedOrder(order);
        setIsProcessing(false);
      } catch (err) {
        setError(err.message || 'Unable to complete checkout.');
        setIsProcessing(false);
      }
    }, 850);
  };

  const handleGoToFulfillment = () => {
    handleCloseModal();
    navigate('/admin/orders');
  };

  const handleTrackConfirmedOrder = () => {
    const orderId = confirmedOrder?.orderId || '';
    const email = confirmedOrder?.customerEmail || '';
    handleCloseModal();
    navigate(
      `/order/lookup?orderId=${encodeURIComponent(orderId)}&email=${encodeURIComponent(email)}`
    );
  };

  // --- Confirmation Screen ---
  if (confirmedOrder) {
    const firstName = confirmedOrder.customerName.split(' ')[0] || 'there';

    return (
      <div
        className="fixed inset-0 z-[70] bg-[#FDFBF9] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label="Order Confirmation"
      >
        <div className="min-h-screen flex items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-2xl bg-white rounded-3xl border border-[#E9DEC4] shadow-2xl overflow-hidden">
            {/* Top confirmation banner */}
            <div className="bg-[#F4ECE1]/60 border-b border-[#E9DEC4] px-6 sm:px-10 py-8 text-center relative">
              <button
                type="button"
                onClick={handleCloseModal}
                className="absolute top-5 right-5 p-2 rounded-full bg-white hover:bg-[#FDFBF9] text-[#2B201D]/60 hover:text-[#2B201D] border border-[#E9DEC4]"
                aria-label="Close confirmation"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="w-14 h-14 rounded-full bg-[#E8F3EC] text-[#1B4332] border border-[#B7D7C2] flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div className="inline-flex items-center gap-2 mb-3">
                <span className="px-3 py-1 rounded-full bg-[#E8F3EC] text-[#1B4332] border border-[#B7D7C2] text-[11px] font-semibold tracking-wide">
                  Payment Confirmed
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold uppercase tracking-wider">
                  TEST MODE
                </span>
              </div>

              <h2 className="font-serif text-2xl sm:text-3xl font-light text-[#B8725C]">
                Thank you, {firstName}!
              </h2>
              <p className="text-xs text-[#2B201D]/75 mt-2">
                Order <span className="font-mono font-semibold text-[#2B201D]">{confirmedOrder.orderId}</span> is confirmed — we&apos;ll start packing it soon.
              </p>

              <div className="inline-flex items-center gap-1.5 mt-3 text-xs text-[#1B4332] bg-white px-3.5 py-1.5 rounded-full border border-[#B7D7C2]">
                <Mail className="w-3.5 h-3.5" />
                <span>Confirmation email sent to {confirmedOrder.customerEmail}</span>
              </div>
            </div>

            {/* Receipt Body */}
            <div className="p-6 sm:p-10 space-y-6">
              {/* Items */}
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-widest text-[#AA6767] mb-3">
                  Order Summary
                </h3>
                <div className="divide-y divide-[#E9DEC4]/60 border border-[#E9DEC4] rounded-2xl overflow-hidden bg-[#FDFBF9]/50">
                  {confirmedOrder.items.map((item) => (
                    <div key={item.lineKey} className="p-4 flex items-start gap-3.5">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-14 h-14 rounded-xl object-cover border border-[#E9DEC4] flex-shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[#2B201D] leading-snug">
                          {item.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-[#2B201D]/65">
                          {item.variantLabel && <span>{item.variantLabel}</span>}
                          <span>· Qty {item.quantity}</span>
                        </div>
                        {item.personalizationNote && (
                          <p className="mt-1.5 text-xs text-[#B8725C] bg-[#F4ECE1]/70 px-2.5 py-1 rounded-lg inline-block">
                            Note: “{item.personalizationNote}”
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

              {/* Shipping & Totals grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                <div className="p-4 rounded-2xl bg-[#FDFBF9] border border-[#E9DEC4]">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-[#AA6767] flex items-center gap-1.5 mb-2">
                    <MapPin className="w-3.5 h-3.5" /> Shipping To
                  </p>
                  <p className="text-xs font-semibold text-[#2B201D]">
                    {confirmedOrder.customerName}
                  </p>
                  <p className="text-xs text-[#2B201D]/75 mt-0.5 leading-relaxed">
                    {confirmedOrder.shippingAddress.line1}
                    {confirmedOrder.shippingAddress.line2 ? `, ${confirmedOrder.shippingAddress.line2}` : ''}
                    <br />
                    {confirmedOrder.shippingAddress.city}, {confirmedOrder.shippingAddress.state}{' '}
                    {confirmedOrder.shippingAddress.postalCode}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#FDFBF9] border border-[#E9DEC4] space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#2B201D]/75">
                    <span>Subtotal</span>
                    <span>{formatCents(confirmedOrder.subtotalCents)}</span>
                  </div>
                  <div className="flex justify-between text-[#2B201D]/75">
                    <span>Shipping</span>
                    <span className={confirmedOrder.shippingCents === 0 ? 'text-[#5C7259] font-semibold' : ''}>
                      {confirmedOrder.shippingCents === 0 ? 'Free' : formatCents(confirmedOrder.shippingCents)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#2B201D]/75">
                    <span>Estimated Tax</span>
                    <span>{formatCents(confirmedOrder.taxCents)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#E9DEC4] text-sm font-semibold text-[#2B201D]">
                    <span>Total Paid</span>
                    <span className="text-[#B8725C]">{formatCents(confirmedOrder.grandTotalCents)}</span>
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="flex-1 py-3 px-4 rounded-full border border-[#E9DEC4] hover:bg-[#F4ECE1] text-[#2B201D] text-xs font-semibold uppercase tracking-wider transition-colors"
                >
                  Continue Shopping
                </button>
                <button
                  type="button"
                  onClick={handleTrackConfirmedOrder}
                  className="flex-1 py-3 px-4 rounded-full border border-[#B8725C] text-[#B8725C] hover:bg-[#F4ECE1] text-xs font-semibold uppercase tracking-wider transition-colors"
                >
                  Track This Order
                </button>
                <button
                  type="button"
                  onClick={handleGoToFulfillment}
                  className="flex-1 py-3 px-4 rounded-full bg-[#B8725C] hover:bg-[#AA6767] text-white text-xs font-semibold uppercase tracking-wider shadow-md transition-colors inline-flex items-center justify-center gap-2"
                >
                  <span>Fulfillment View</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => setIsSupportOpen(true)}
                  className="inline-flex items-center gap-1.5 text-[11px] text-[#2B201D]/60 hover:text-[#B8725C] underline underline-offset-2"
                >
                  <LifeBuoy className="w-3.5 h-3.5" />
                  <span>Having issues with your order?</span>
                </button>
              </div>
            </div>
          </div>
        </div>
        {isSupportOpen && (
          <SupportIssueModal
            isOpen
            onClose={() => setIsSupportOpen(false)}
            defaultContext="Checkout"
            orderNumber={confirmedOrder.orderId}
          />
        )}
      </div>
    );
  }

  // --- Stripe Hosted Checkout Split Screen ---
  return (
    <div
      className="fixed inset-0 z-[70] bg-white overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Stripe Checkout"
    >
      <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12">
        {/* Left Column: Triya Designs Order Summary */}
        <div className="lg:col-span-5 bg-[#F4ECE1]/60 border-b lg:border-b-0 lg:border-r border-[#E9DEC4] px-6 sm:px-10 lg:px-12 py-8 lg:py-12 flex flex-col justify-between">
          <div className="max-w-md mx-auto w-full lg:ml-auto lg:mr-0">
            {/* Brand + Back */}
            <button
              type="button"
              onClick={handleCloseModal}
              className="inline-flex items-center gap-2 text-xs font-medium text-[#2B201D]/70 hover:text-[#B8725C] transition-colors mb-8"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Triya Designs</span>
            </button>

            <div className="flex items-center gap-2.5 mb-2">
              <span className="font-serif text-lg font-semibold text-[#2B201D]">
                Triya Designs
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold uppercase tracking-wider">
                TEST MODE
              </span>
            </div>

            <p className="text-xs text-[#2B201D]/60">Pay Triya Designs</p>
            <div className="text-3xl sm:text-4xl font-semibold text-[#2B201D] tracking-tight mt-1 mb-8">
              {formatCents(totals.grandTotalCents)}
            </div>

            {/* Line Items */}
            <div className="space-y-4">
              {totals.items.map((item) => (
                <div key={item.lineKey} className="flex items-start gap-3.5">
                  <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-white border border-[#E9DEC4] flex-shrink-0">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#2B201D] text-white text-[10px] font-bold flex items-center justify-center">
                      {item.quantity}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#2B201D] leading-snug">
                      {item.title}
                    </p>
                    {item.variantLabel && (
                      <p className="text-xs text-[#2B201D]/65 mt-0.5">{item.variantLabel}</p>
                    )}
                    {item.personalizationNote && (
                      <p className="text-[11px] text-[#B8725C] mt-1 bg-white/80 border border-[#E9DEC4] rounded-md px-2 py-0.5 inline-block">
                        Note: {item.personalizationNote}
                      </p>
                    )}
                  </div>
                  <span className="text-sm font-medium text-[#2B201D] whitespace-nowrap">
                    {formatCents(item.lineTotalCents)}
                  </span>
                </div>
              ))}
            </div>

            {/* Totals breakdown */}
            <div className="mt-8 pt-6 border-t border-[#E9DEC4] space-y-2.5 text-xs">
              <div className="flex justify-between text-[#2B201D]/75">
                <span>Subtotal</span>
                <span className="font-medium text-[#2B201D]">{formatCents(totals.subtotalCents)}</span>
              </div>
              <div className="flex justify-between text-[#2B201D]/75">
                <span>Shipping (US Standard)</span>
                <span className={totals.shippingCents === 0 ? 'text-[#5C7259] font-semibold' : 'font-medium text-[#2B201D]'}>
                  {totals.shippingCents === 0 ? 'Free' : formatCents(totals.shippingCents)}
                </span>
              </div>
              <div className="flex justify-between text-[#2B201D]/75">
                <span>Estimated tax (7%)</span>
                <span className="font-medium text-[#2B201D]">{formatCents(totals.taxCents)}</span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E9DEC4] text-sm font-semibold text-[#2B201D]">
                <span>Total due</span>
                <span>{formatCents(totals.grandTotalCents)}</span>
              </div>
            </div>
          </div>

          <div className="max-w-md mx-auto w-full lg:ml-auto lg:mr-0 mt-10 pt-4 text-[11px] text-[#2B201D]/50 flex items-center gap-2">
            <span>Powered by</span>
            <span className="font-bold tracking-tight text-[#635BFF] text-xs">stripe</span>
            <span>·</span>
            <span>Terms</span>
            <span>Privacy</span>
          </div>
        </div>

        {/* Right Column: Contact, Shipping & Card Form */}
        <div className="lg:col-span-7 bg-white px-6 sm:px-10 lg:px-14 py-8 lg:py-12">
          <form onSubmit={handleSubmit} className="max-w-lg mx-auto lg:mx-0 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-sans text-lg font-semibold text-[#2B201D]">
                Shipping &amp; Payment
              </h2>
              <button
                type="button"
                onClick={handleFillDemo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F5EFE6] hover:bg-[#E9DEC4] text-[#3B2A22] border border-[#D4C3B0] text-xs font-semibold transition-colors"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#B8725C]" />
                <span>Fill Demo Customer</span>
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {error}
              </div>
            )}

            {/* Contact */}
            <div className="space-y-1.5">
              <label htmlFor="checkout-email" className="block text-xs font-medium text-[#2B201D]/80">
                Email
              </label>
              <input
                id="checkout-email"
                type="email"
                required
                placeholder="you@example.com"
                value={form.email}
                onChange={handleFieldChange('email')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm text-[#2B201D] focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
              />
            </div>

            {/* Shipping Address */}
            <div className="space-y-3">
              <span className="block text-xs font-medium text-[#2B201D]/80">
                Shipping address
              </span>

              <input
                type="text"
                required
                placeholder="Full name"
                value={form.fullName}
                onChange={handleFieldChange('fullName')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm text-[#2B201D] focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
              />

              <input
                type="text"
                required
                placeholder="Address line 1"
                value={form.line1}
                onChange={handleFieldChange('line1')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm text-[#2B201D] focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
              />

              <input
                type="text"
                placeholder="Apartment, suite, etc. (optional)"
                value={form.line2}
                onChange={handleFieldChange('line2')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm text-[#2B201D] focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
              />

              <div className="grid grid-cols-6 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="City"
                  value={form.city}
                  onChange={handleFieldChange('city')}
                  className="col-span-3 px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm text-[#2B201D] focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
                />
                <input
                  type="text"
                  required
                  maxLength={2}
                  placeholder="State"
                  value={form.state}
                  onChange={handleFieldChange('state')}
                  className="col-span-1 px-3 py-2.5 rounded-lg border border-gray-300 text-sm text-[#2B201D] uppercase focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
                />
                <input
                  type="text"
                  required
                  placeholder="ZIP"
                  value={form.postalCode}
                  onChange={handleFieldChange('postalCode')}
                  className="col-span-2 px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm text-[#2B201D] focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
                />
              </div>
            </div>

            {/* Payment Method (Stripe Test Card UI) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="block text-xs font-medium text-[#2B201D]/80">
                  Payment method
                </span>
                <span className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded font-medium">
                  Test card · No real charge
                </span>
              </div>

              <div className="rounded-xl border border-gray-300 overflow-hidden bg-white shadow-xs">
                <div className="px-3.5 py-2.5 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#2B201D]">
                    <CreditCard className="w-4 h-4 text-[#635BFF]" />
                    <span>Card</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-gray-500">
                    <span className="px-1.5 py-0.5 rounded bg-white border border-gray-200">VISA</span>
                    <span className="px-1.5 py-0.5 rounded bg-white border border-gray-200">MC</span>
                  </div>
                </div>

                <div className="divide-y divide-gray-200 text-sm font-mono text-[#2B201D]">
                  <div className="px-3.5 py-2.5 flex items-center justify-between bg-white">
                    <span>4242 •••• •••• 4242</span>
                    <span className="text-[10px] font-sans text-gray-400">Test Visa</span>
                  </div>
                  <div className="grid grid-cols-2 divide-x divide-gray-200 bg-white">
                    <div className="px-3.5 py-2.5">12 / 28</div>
                    <div className="px-3.5 py-2.5">424</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Pay CTA */}
            <button
              type="submit"
              disabled={isProcessing || totals.items.length === 0}
              className="w-full py-3.5 px-6 rounded-xl bg-[#635BFF] hover:bg-[#5249F5] disabled:opacity-60 text-white font-semibold text-sm shadow-md transition-all flex items-center justify-center gap-2"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processing payment...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Pay {formatCents(totals.grandTotalCents)}</span>
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-3 text-[11px] text-[#2B201D]/55">
              <span>Encrypted checkout session</span>
              <span>·</span>
              <button
                type="button"
                onClick={() => setIsSupportOpen(true)}
                className="inline-flex items-center gap-1 hover:text-[#B8725C] underline underline-offset-2"
              >
                <LifeBuoy className="w-3 h-3" />
                <span>Having issues?</span>
              </button>
            </div>
          </form>
        </div>
      </div>
      {isSupportOpen && (
        <SupportIssueModal
          isOpen
          onClose={() => setIsSupportOpen(false)}
          defaultContext="Checkout"
        />
      )}
    </div>
  );
}

export default SimulatedStripeCheckout;
