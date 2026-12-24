import { useState, useMemo } from 'react';
import {
  Building2,
  Plus,
  Trash2,
  Link2,
  Copy,
  Check,
  CreditCard,
  Landmark,
  ShieldCheck,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { formatCents } from '../../data/prototypeCatalog';
import { createSimulatedB2BOrder } from '../../utils/prototypeStore';

const SAMPLE_B2B_QUOTES = [
  {
    quoteId: 'QT-2026-104',
    companyName: 'Sunrise Cafe LLC',
    customerName: 'Maya Lin',
    customerEmail: 'maya@sunrisecafe.com',
    requestedDate: 'Dec 18, 2026',
    summary: 'Custom walnut menu boards + 100 engraved logo coasters for Austin flagship',
    shippingAddress: {
      line1: '412 South Congress Ave',
      line2: 'Suite B',
      city: 'Austin',
      state: 'TX',
      postalCode: '78704',
      country: 'US',
    },
    defaultItems: [
      { id: 'li-1', description: 'Custom Laser-Engraved Walnut Menu Boards', quantity: 10, unitDollars: '85.00' },
      { id: 'li-2', description: 'Logo Cork & Wood Coaster Set (50-pack)', quantity: 2, unitDollars: '75.00' },
    ],
    defaultShippingDollars: '25.00',
    defaultTaxExempt: true,
    defaultCertId: 'TX-RESALE-88412',
  },
  {
    quoteId: 'QT-2026-109',
    companyName: 'Kapoor Events & Design',
    customerName: 'Riya Kapoor',
    customerEmail: 'riya@kapoorevents.com',
    requestedDate: 'Dec 20, 2026',
    summary: 'Gold mirror acrylic welcome sign + 120 custom laser-cut guest place cards',
    shippingAddress: {
      line1: '2910 Maple Ave',
      line2: '',
      city: 'Dallas',
      state: 'TX',
      postalCode: '75201',
      country: 'US',
    },
    defaultItems: [
      { id: 'li-1', description: '24x36" Gold Mirror Acrylic Welcome Sign', quantity: 1, unitDollars: '185.00' },
      { id: 'li-2', description: 'Laser-Cut Gold Glitter Guest Place Cards', quantity: 120, unitDollars: '3.25' },
    ],
    defaultShippingDollars: '35.00',
    defaultTaxExempt: false,
    defaultCertId: '',
  },
  {
    quoteId: 'QT-2026-112',
    companyName: 'Lone Star Realty Group',
    customerName: 'Devon Brooks',
    customerEmail: 'devon@lonestarrealty.co',
    requestedDate: 'Dec 22, 2026',
    summary: '75 custom house-shaped acrylic closing gift keychains with branded backing cards',
    shippingAddress: {
      line1: '800 Town & Country Blvd',
      line2: 'Floor 3',
      city: 'Houston',
      state: 'TX',
      postalCode: '77024',
      country: 'US',
    },
    defaultItems: [
      { id: 'li-1', description: 'Custom Branded Acrylic Closing Gift Keychains', quantity: 75, unitDollars: '6.50' },
      { id: 'li-2', description: 'Custom Foil-Stamped Backing Cards', quantity: 75, unitDollars: '1.20' },
    ],
    defaultShippingDollars: '18.00',
    defaultTaxExempt: true,
    defaultCertId: 'TX-EXEMPT-44109',
  },
];

function parseDollarsToCents(raw) {
  const num = Number.parseFloat(String(raw || '0').replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

function estimateFeesCents(amountCents) {
  if (amountCents <= 0) {
    return { cardFeeCents: 0, achFeeCents: 0, achSavingsCents: 0 };
  }
  const cardFeeCents = Math.round(amountCents * 0.029) + 30;
  const achFeeCents = Math.min(500, Math.round(amountCents * 0.008));
  return {
    cardFeeCents,
    achFeeCents,
    achSavingsCents: Math.max(0, cardFeeCents - achFeeCents),
  };
}

export default function B2BQuoteToPayTab({ onOrderConverted, onShowToast }) {
  const [selectedQuoteId, setSelectedQuoteId] = useState(SAMPLE_B2B_QUOTES[0].quoteId);
  const [lineItems, setLineItems] = useState(() =>
    SAMPLE_B2B_QUOTES[0].defaultItems.map((item) => ({ ...item }))
  );
  const [shippingDollars, setShippingDollars] = useState(
    SAMPLE_B2B_QUOTES[0].defaultShippingDollars
  );
  const [paymentSchedule, setPaymentSchedule] = useState('DEPOSIT_50');
  const [allowAch, setAllowAch] = useState(true);
  const [taxExempt, setTaxExempt] = useState(SAMPLE_B2B_QUOTES[0].defaultTaxExempt);
  const [taxCertId, setTaxCertId] = useState(SAMPLE_B2B_QUOTES[0].defaultCertId);
  const [copiedLink, setCopiedLink] = useState(false);
  const [convertedMap, setConvertedMap] = useState({});

  const selectedQuote = useMemo(
    () => SAMPLE_B2B_QUOTES.find((q) => q.quoteId === selectedQuoteId) || SAMPLE_B2B_QUOTES[0],
    [selectedQuoteId]
  );

  const handleSelectQuote = (quote) => {
    setSelectedQuoteId(quote.quoteId);
    setLineItems(quote.defaultItems.map((item) => ({ ...item })));
    setShippingDollars(quote.defaultShippingDollars);
    setTaxExempt(quote.defaultTaxExempt);
    setTaxCertId(quote.defaultCertId);
    setCopiedLink(false);
  };

  const handleAddLineItem = () => {
    setLineItems((prev) => [
      ...prev,
      {
        id: `li-${Date.now()}`,
        description: 'Custom B2B Design / Production Item',
        quantity: 1,
        unitDollars: '50.00',
      },
    ]);
  };

  const handleUpdateLineItem = (id, field, value) => {
    setLineItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveLineItem = (id) => {
    setLineItems((prev) => (prev.length > 1 ? prev.filter((item) => item.id !== id) : prev));
  };

  const normalizedItems = useMemo(
    () =>
      lineItems.map((item) => {
        const quantity = Math.max(1, Number.parseInt(String(item.quantity || 1), 10) || 1);
        const unitAmountCents = parseDollarsToCents(item.unitDollars);
        return {
          id: item.id,
          description: (item.description || '').trim() || 'Custom B2B Item',
          quantity,
          unitAmountCents,
          lineTotalCents: quantity * unitAmountCents,
        };
      }),
    [lineItems]
  );

  const totals = useMemo(() => {
    const subtotalCents = normalizedItems.reduce((sum, i) => sum + i.lineTotalCents, 0);
    const shippingCents = parseDollarsToCents(shippingDollars);
    const estimatedTaxCents = taxExempt ? 0 : Math.round((subtotalCents + shippingCents) * 0.0825);
    const fullTotalCents = subtotalCents + shippingCents + estimatedTaxCents;
    const amountDueCents =
      paymentSchedule === 'DEPOSIT_50' ? Math.ceil(fullTotalCents / 2) : fullTotalCents;
    const balanceRemainingCents = fullTotalCents - amountDueCents;
    const fees = estimateFeesCents(amountDueCents);
    return {
      subtotalCents,
      shippingCents,
      estimatedTaxCents,
      fullTotalCents,
      amountDueCents,
      balanceRemainingCents,
      fees,
    };
  }, [normalizedItems, shippingDollars, taxExempt, paymentSchedule]);

  const paymentLinkSlug = `${selectedQuote.quoteId.toLowerCase()}-${
    paymentSchedule === 'DEPOSIT_50' ? '50dep' : 'full'
  }${allowAch ? '-ach' : ''}`;
  const brandedPaymentLinkUrl = `https://triyadesigns.com/pay/${paymentLinkSlug}`;

  const handleCopyPaymentLink = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(brandedPaymentLinkUrl).catch(() => {});
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
    if (onShowToast) {
      onShowToast(`Copied branded Payment Link for ${selectedQuote.quoteId}`);
    }
  };

  const handleSimulatePaidConversion = () => {
    const newOrder = createSimulatedB2BOrder({
      quoteId: selectedQuote.quoteId,
      companyName: selectedQuote.companyName,
      customerName: selectedQuote.customerName,
      customerEmail: selectedQuote.customerEmail,
      shippingAddress: selectedQuote.shippingAddress,
      lineItems: normalizedItems,
      subtotalCents: totals.subtotalCents,
      shippingCents: totals.shippingCents,
      taxCents: totals.estimatedTaxCents,
      amountDueCents: totals.amountDueCents,
      balanceRemainingCents: totals.balanceRemainingCents,
      paymentSchedule,
      allowAchBankTransfer: allowAch,
      taxExempt,
      taxExemptCertificateId: taxCertId.trim(),
      paymentLinkUrl: brandedPaymentLinkUrl,
    });

    setConvertedMap((prev) => ({
      ...prev,
      [selectedQuote.quoteId]: newOrder.orderId,
    }));

    if (onShowToast) {
      onShowToast(
        `Simulated payment for ${selectedQuote.quoteId} → Order ${newOrder.orderId} added to To Pack!`
      );
    }
  };

  const convertedOrderId = convertedMap[selectedQuote.quoteId] || null;

  return (
    <div className="space-y-6">
      {/* Quote Selector Strip */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9A533E]">
            1. Select Incoming B2B Quote
          </span>
          <span className="text-[11px] text-[#2B201D]/60">
            Prototype preview · Live B2B quotes/ untouched
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {SAMPLE_B2B_QUOTES.map((quote) => {
            const isSelected = quote.quoteId === selectedQuote.quoteId;
            const convertedId = convertedMap[quote.quoteId];
            return (
              <button
                key={quote.quoteId}
                type="button"
                onClick={() => handleSelectQuote(quote)}
                className={`text-left p-4 rounded-2xl border transition-all ${
                  isSelected
                    ? 'bg-white border-[#B8725C] ring-1 ring-[#B8725C]/25 shadow-sm'
                    : 'bg-white/80 hover:bg-white border-[#E9DEC4]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-semibold text-[#9A533E]">
                    {quote.quoteId}
                  </span>
                  {convertedId ? (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E8F3EC] text-[#1B4332] border border-[#B7D7C2]">
                      Paid → {convertedId}
                    </span>
                  ) : (
                    <span className="text-[10px] font-medium text-[#2B201D]/55">
                      {quote.requestedDate}
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold text-[#2B201D] mt-1.5 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#B8725C] flex-shrink-0" />
                  <span className="truncate">{quote.companyName}</span>
                </p>
                <p className="text-xs text-[#2B201D]/65 mt-0.5">
                  {quote.customerName} · {quote.customerEmail}
                </p>
                <p className="text-[11px] text-[#2B201D]/75 mt-2 line-clamp-2">{quote.summary}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split: Builder (Left) + Branded Payment Link Preview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Custom Line Items & Payment Link Configuration */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E9DEC4] shadow-sm p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-[#E9DEC4] pb-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#9A533E]">
                2. Configure Custom Quote Invoice
              </span>
              <h2 className="text-lg font-serif text-[#2B201D] mt-0.5">
                {selectedQuote.companyName}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleAddLineItem}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F5EFE6] hover:bg-[#EFE4D6] text-[#9A533E] text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Line Item</span>
            </button>
          </div>

          {/* Line Items */}
          <div className="space-y-3">
            {lineItems.map((item, idx) => {
              const lineTotalCents = normalizedItems[idx]?.lineTotalCents || 0;
              return (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl bg-[#FDFBF9] border border-[#E9DEC4] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                >
                  <div className="sm:col-span-6">
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#3B2A22] mb-1">
                      Description
                    </label>
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => handleUpdateLineItem(item.id, 'description', e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#D4C3B0] text-xs text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#3B2A22] mb-1">
                      Qty
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="10000"
                      value={item.quantity}
                      onChange={(e) => handleUpdateLineItem(item.id, 'quantity', e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-white border border-[#D4C3B0] text-xs text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#3B2A22] mb-1">
                      Unit Price ($)
                    </label>
                    <input
                      type="text"
                      value={item.unitDollars}
                      onChange={(e) => handleUpdateLineItem(item.id, 'unitDollars', e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-white border border-[#D4C3B0] text-xs font-mono text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                    />
                  </div>
                  <div className="sm:col-span-1 flex items-center justify-between sm:justify-end gap-2">
                    <span className="text-xs font-semibold text-[#2B201D] sm:hidden">
                      {formatCents(lineTotalCents)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveLineItem(item.id)}
                      disabled={lineItems.length <= 1}
                      aria-label="Remove line item"
                      className="p-2 rounded-lg text-[#2B201D]/45 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Shipping & Payment Schedule */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E9DEC4]">
            <div>
              <label
                htmlFor="b2b-shipping-input"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#3B2A22] mb-1.5"
              >
                Custom Shipping ($)
              </label>
              <input
                id="b2b-shipping-input"
                type="text"
                value={shippingDollars}
                onChange={(e) => setShippingDollars(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D4C3B0] text-xs font-mono text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
              />
            </div>

            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#3B2A22] mb-1.5">
                Payment Schedule
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentSchedule('DEPOSIT_50')}
                  className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                    paymentSchedule === 'DEPOSIT_50'
                      ? 'bg-[#B8725C] text-white border-[#B8725C]'
                      : 'bg-white text-[#2B201D] border-[#D4C3B0] hover:bg-[#F5EFE6]'
                  }`}
                >
                  50% Deposit
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentSchedule('FULL')}
                  className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                    paymentSchedule === 'FULL'
                      ? 'bg-[#B8725C] text-white border-[#B8725C]'
                      : 'bg-white text-[#2B201D] border-[#D4C3B0] hover:bg-[#F5EFE6]'
                  }`}
                >
                  100% Upfront
                </button>
              </div>
            </div>
          </div>

          {/* Toggles: Card + ACH & B2B Tax-Exempt */}
          <div className="space-y-3 pt-2 border-t border-[#E9DEC4]">
            <label className="flex items-start justify-between gap-4 p-3.5 rounded-2xl bg-[#FDFBF9] border border-[#E9DEC4] cursor-pointer">
              <div className="space-y-0.5">
                <span className="text-xs font-semibold text-[#2B201D] flex items-center gap-1.5">
                  <Landmark className="w-3.5 h-3.5 text-[#1B4332]" />
                  Enable Card + ACH Bank Transfer (0.8%, $5 cap)
                </span>
                <p className="text-[11px] text-[#2B201D]/65">
                  Est. Card fee: {formatCents(totals.fees.cardFeeCents)} vs. ACH fee:{' '}
                  <span className="font-semibold text-[#1B4332]">
                    {formatCents(totals.fees.achFeeCents)}
                  </span>{' '}
                  (saves {formatCents(totals.fees.achSavingsCents)} on this payment).
                </p>
              </div>
              <input
                type="checkbox"
                checked={allowAch}
                onChange={(e) => setAllowAch(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#1B4332]"
              />
            </label>

            <div className="p-3.5 rounded-2xl bg-[#FDFBF9] border border-[#E9DEC4] space-y-2.5">
              <label className="flex items-start justify-between gap-4 cursor-pointer">
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-[#2B201D] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#9A533E]" />
                    B2B Tax-Exempt (Resale / Exemption Certificate)
                  </span>
                  <p className="text-[11px] text-[#2B201D]/65">
                    {taxExempt
                      ? 'Stripe Automatic Tax disabled — $0.00 sales tax collected.'
                      : 'Stripe Automatic Tax enabled (est. TX 8.25% applied in preview).'}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={taxExempt}
                  onChange={(e) => setTaxExempt(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#B8725C]"
                />
              </label>

              {taxExempt && (
                <div>
                  <label
                    htmlFor="b2b-tax-cert-input"
                    className="block text-[10px] font-semibold uppercase tracking-wider text-[#3B2A22] mb-1"
                  >
                    Tax-Exempt / Resale Certificate ID (optional)
                  </label>
                  <input
                    id="b2b-tax-cert-input"
                    type="text"
                    placeholder="e.g. TX-RESALE-88412"
                    value={taxCertId}
                    onChange={(e) => setTaxCertId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#D4C3B0] text-xs font-mono text-[#2B201D] focus:outline-none focus:border-[#B8725C]"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Branded triyadesigns.com Payment Link Preview & Simulate Conversion */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-[#E9DEC4] shadow-sm overflow-hidden">
          <div className="px-6 py-4 bg-[#2B201D] text-[#FDFBF9] flex items-center justify-between">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#E9DEC4]/80">
                Branded Stripe Payment Link
              </span>
              <p className="font-serif text-lg tracking-wide text-[#FDFBF9]">Triya Designs</p>
            </div>
            <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-[#B8725C] text-white">
              {paymentSchedule === 'DEPOSIT_50' ? '50% Deposit' : '100% Upfront'}
            </span>
          </div>

          <div className="p-6 space-y-5">
            {/* Branded URL Copy Box */}
            <div className="p-3 rounded-2xl bg-[#F5EFE6] border border-[#D4C3B0] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Link2 className="w-4 h-4 text-[#9A533E] flex-shrink-0" />
                <span className="text-xs font-mono text-[#2B201D] truncate">
                  {brandedPaymentLinkUrl}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyPaymentLink}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white hover:bg-[#FDFBF9] border border-[#D4C3B0] text-[11px] font-semibold text-[#3B2A22] flex-shrink-0"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3 h-3 text-[#1B4332]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 text-[#B8725C]" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            {/* Client & Line Items Preview */}
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-[#2B201D]/70">
                <span>Billed to</span>
                <span className="font-semibold text-[#2B201D]">
                  {selectedQuote.companyName} ({selectedQuote.customerName})
                </span>
              </div>
              <div className="border-t border-[#E9DEC4] pt-2.5 space-y-1.5">
                {normalizedItems.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-3">
                    <span className="text-[#2B201D]/85">
                      {item.description} ×{item.quantity}
                    </span>
                    <span className="font-mono text-[#2B201D] whitespace-nowrap">
                      {formatCents(item.lineTotalCents)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals Breakdown */}
            <div className="border-t border-[#E9DEC4] pt-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between text-[#2B201D]/70">
                <span>Subtotal</span>
                <span className="font-mono">{formatCents(totals.subtotalCents)}</span>
              </div>
              <div className="flex justify-between text-[#2B201D]/70">
                <span>Shipping (US)</span>
                <span className="font-mono">{formatCents(totals.shippingCents)}</span>
              </div>
              <div className="flex justify-between text-[#2B201D]/70">
                <span>
                  {taxExempt
                    ? `Sales Tax (Exempt${taxCertId.trim() ? ` · ${taxCertId.trim()}` : ''})`
                    : 'Estimated Tax (Stripe Tax)'}
                </span>
                <span className="font-mono">{formatCents(totals.estimatedTaxCents)}</span>
              </div>
              {paymentSchedule === 'DEPOSIT_50' && (
                <div className="flex justify-between text-[#2B201D]/70 pt-1">
                  <span>Full Quote Total</span>
                  <span className="font-mono">{formatCents(totals.fullTotalCents)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline pt-2 border-t border-[#E9DEC4]">
                <span className="font-semibold text-[#2B201D]">
                  {paymentSchedule === 'DEPOSIT_50' ? 'Due Today (50% Deposit)' : 'Total Due Today'}
                </span>
                <span className="font-serif text-xl font-bold text-[#1B4332]">
                  {formatCents(totals.amountDueCents)}
                </span>
              </div>
              {totals.balanceRemainingCents > 0 && (
                <p className="text-[11px] text-[#9A533E] text-right">
                  Remaining balance due before shipment: {formatCents(totals.balanceRemainingCents)}
                </p>
              )}
            </div>

            {/* Accepted Methods Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FDFBF9] border border-[#E9DEC4] text-[11px] text-[#2B201D]">
                <CreditCard className="w-3 h-3 text-[#B8725C]" />
                Card
              </span>
              {allowAch && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E8F3EC] border border-[#B7D7C2] text-[11px] font-medium text-[#1B4332]">
                  <Landmark className="w-3 h-3" />
                  ACH Bank Transfer (0.8%, $5 cap)
                </span>
              )}
              {taxExempt && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5EFE6] border border-[#D4C3B0] text-[11px] font-medium text-[#9A533E]">
                  <ShieldCheck className="w-3 h-3" />
                  B2B Tax-Exempt
                </span>
              )}
            </div>

            {/* Simulate Payment & Convert Action */}
            <div className="pt-2 space-y-2.5">
              <button
                type="button"
                onClick={handleSimulatePaidConversion}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-semibold uppercase tracking-wider shadow-xs transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>Simulate Paid Quote → Convert to Order</span>
              </button>

              {convertedOrderId && (
                <button
                  type="button"
                  onClick={() => onOrderConverted && onOrderConverted(convertedOrderId)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F5EFE6] hover:bg-[#EFE4D6] border border-[#D4C3B0] text-[#9A533E] text-xs font-semibold transition-colors"
                >
                  <span>View {convertedOrderId} in To Pack Queue</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
