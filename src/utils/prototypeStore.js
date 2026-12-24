import {
  PROTOTYPE_PRODUCTS,
  getProductBySku,
  getProductVariant,
  getProductUnitPriceCents,
} from '../data/prototypeCatalog';

import {
  DEFAULT_FREE_SHIPPING_THRESHOLD_CENTS,
  DEFAULT_SHIPPING_RATE_CENTS,
} from '../../shared/utils/money';

export const FLAT_SHIPPING_CENTS = DEFAULT_SHIPPING_RATE_CENTS; // $4.99
export const FREE_SHIPPING_THRESHOLD_CENTS = DEFAULT_FREE_SHIPPING_THRESHOLD_CENTS; // $35.00
export const ESTIMATED_TAX_RATE = 0.07;
export const PROTOTYPE_UPDATED_EVENT = 'triya_prototype_updated';

const CART_STORAGE_KEY = 'triya_prototype_cart_v2';
const ORDERS_STORAGE_KEY = 'triya_prototype_orders_v2';
const LEGACY_STORAGE_KEYS = ['triya_prototype_cart_v1', 'triya_prototype_orders_v1'];

function cleanupLegacyKeys() {
  if (typeof window === 'undefined') return;
  LEGACY_STORAGE_KEYS.forEach((key) => {
    if (window.localStorage.getItem(key) !== null) {
      window.localStorage.removeItem(key);
    }
  });
}

function safeParseJson(raw, fallback) {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function dispatchPrototypeUpdate(detail = {}) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PROTOTYPE_UPDATED_EVENT, { detail }));
  }
}

function buildSeedOrders() {
  const now = Date.now();
  const threeHoursAgo = new Date(now - 3 * 60 * 60 * 1000).toISOString();
  const twoDaysAgo = new Date(now - 48 * 60 * 60 * 1000).toISOString();
  const thirtySixHoursAgo = new Date(now - 36 * 60 * 60 * 1000).toISOString();
  const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000).toISOString();

  const nameConfetti = getProductBySku('TR-CONF-NAME');
  const trashDecals = getProductBySku('TR-DECL-TRASH');
  const braidedRakhis = getProductBySku('TR-RAKH-BRAID');

  const order1Subtotal = 2100 * 2 + 1199; // 2x 100-pc Custom Name Confetti + 1x Trash & Recycling Decals = 5399
  const order1Tax = Math.round(order1Subtotal * ESTIMATED_TAX_RATE);

  const order2Subtotal = 4200; // 1x Complete Set of 3 Braided Rakhis = 4200
  const order2Tax = Math.round(order2Subtotal * ESTIMATED_TAX_RATE);

  return [
    {
      orderId: 'ord_TR260418A',
      createdAt: threeHoursAgo,
      status: 'paid',
      paymentStatus: 'paid',
      fulfillmentStatus: 'unfulfilled',
      paymentMethodSummary: 'Visa •••• 4242',
      customerName: 'Ananya Sharma',
      customerEmail: 'ananya.sharma@example.com',
      shippingAddress: {
        line1: '742 Cedar Grove Ln',
        line2: 'Apt 4B',
        city: 'Austin',
        state: 'TX',
        postalCode: '78704',
        country: 'US',
      },
      items: [
        {
          lineKey: 'TR-CONF-NAME::pack-100::Aarav & Priya — Gold Glitter',
          sku: 'TR-CONF-NAME',
          productId: nameConfetti.productId,
          title: nameConfetti.title,
          imageUrl: nameConfetti.imageUrl,
          variantId: 'pack-100',
          variantLabel: '100 Pieces',
          personalizationNote: 'Aarav & Priya — Gold Glitter',
          quantity: 2,
          unitPriceCents: 2100,
          lineTotalCents: 4200,
          leadTimeText: nameConfetti.leadTimeText,
        },
        {
          lineKey: 'TR-DECL-TRASH::matte-black::',
          sku: 'TR-DECL-TRASH',
          productId: trashDecals.productId,
          title: trashDecals.title,
          imageUrl: trashDecals.imageUrl,
          variantId: 'matte-black',
          variantLabel: 'Matte Black',
          personalizationNote: '',
          quantity: 1,
          unitPriceCents: 1199,
          lineTotalCents: 1199,
          leadTimeText: trashDecals.leadTimeText,
        },
      ],
      subtotalCents: order1Subtotal,
      shippingCents: 0,
      taxCents: order1Tax,
      grandTotalCents: order1Subtotal + order1Tax,
      trackingInfo: null,
      fulfillmentEvents: [
        {
          id: 'evt_seed_1',
          type: 'payment_confirmed',
          label: 'Stripe Checkout payment confirmed',
          note: 'Visa •••• 4242 · Free US shipping unlocked',
          timestamp: threeHoursAgo,
        },
      ],
    },
    {
      orderId: 'ord_TR260415B',
      createdAt: twoDaysAgo,
      status: 'paid',
      paymentStatus: 'paid',
      fulfillmentStatus: 'shipped',
      paymentMethodSummary: 'Mastercard •••• 4242',
      customerName: 'Maya Lin-Patel',
      customerEmail: 'maya.patel@example.com',
      shippingAddress: {
        line1: '1840 Willow Creek Dr',
        line2: '',
        city: 'Portland',
        state: 'OR',
        postalCode: '97205',
        country: 'US',
      },
      items: [
        {
          lineKey: 'TR-RAKH-BRAID::set-of-3::',
          sku: 'TR-RAKH-BRAID',
          productId: braidedRakhis.productId,
          title: braidedRakhis.title,
          imageUrl: braidedRakhis.imageUrl,
          variantId: 'set-of-3',
          variantLabel: 'Complete Set of 3',
          personalizationNote: '',
          quantity: 1,
          unitPriceCents: 4200,
          lineTotalCents: 4200,
          leadTimeText: braidedRakhis.leadTimeText,
        },
      ],
      subtotalCents: order2Subtotal,
      shippingCents: FLAT_SHIPPING_CENTS,
      taxCents: order2Tax,
      grandTotalCents: order2Subtotal + FLAT_SHIPPING_CENTS + order2Tax,
      trackingInfo: {
        carrier: 'USPS',
        trackingNumber: '9400111899223847561209',
        note: 'Wrapped in kraft tissue with care card',
        shippedAt: oneDayAgo,
      },
      fulfillmentEvents: [
        {
          id: 'evt_seed_2a',
          type: 'payment_confirmed',
          label: 'Stripe Checkout payment confirmed',
          note: 'Card •••• 4242',
          timestamp: twoDaysAgo,
        },
        {
          id: 'evt_seed_2b',
          type: 'mark_processing',
          label: 'Started packing order',
          note: 'Inventory checked and pulled',
          timestamp: thirtySixHoursAgo,
        },
        {
          id: 'evt_seed_2c',
          type: 'mark_shipped',
          label: 'Shipped via USPS',
          note: 'Tracking #9400111899223847561209 · Wrapped in kraft tissue with care card',
          timestamp: oneDayAgo,
        },
      ],
    },
  ];
}

function buildLineKey(sku, variantId, personalizationNote = '') {
  const cleanVariant = variantId || 'default';
  const cleanNote = (personalizationNote || '').trim();
  return `${sku}::${cleanVariant}::${cleanNote}`;
}

export function getCart() {
  if (typeof window === 'undefined') return [];
  cleanupLegacyKeys();
  const raw = window.localStorage.getItem(CART_STORAGE_KEY);
  const parsed = safeParseJson(raw, []);
  return Array.isArray(parsed) ? parsed : [];
}

export function saveCart(cart) {
  const safeCart = Array.isArray(cart) ? cart : [];
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(safeCart));
    dispatchPrototypeUpdate({ scope: 'cart' });
  }
  return safeCart;
}

export function addToCart({ sku, variantId = null, quantity = 1, personalizationNote = '' }) {
  const product = getProductBySku(sku);
  if (!product || !product.directCheckoutEnabled) {
    return getCart();
  }

  const resolvedVariant = getProductVariant(product, variantId);
  const resolvedVariantId = resolvedVariant ? resolvedVariant.id : null;
  const trimmedNote = product.allowPersonalization ? (personalizationNote || '').trim() : '';
  const safeQty = Math.max(1, Math.floor(Number(quantity) || 1));
  const lineKey = buildLineKey(product.sku, resolvedVariantId, trimmedNote);

  const currentCart = getCart();
  const existingIndex = currentCart.findIndex((item) => item.lineKey === lineKey);

  let nextCart;
  if (existingIndex >= 0) {
    nextCart = currentCart.map((item, idx) =>
      idx === existingIndex
        ? { ...item, quantity: item.quantity + safeQty }
        : item
    );
  } else {
    nextCart = [
      ...currentCart,
      {
        lineKey,
        sku: product.sku,
        variantId: resolvedVariantId,
        quantity: safeQty,
        personalizationNote: trimmedNote,
      },
    ];
  }

  return saveCart(nextCart);
}

export function updateCartItemQty(lineKey, delta) {
  const currentCart = getCart();
  const nextCart = currentCart
    .map((item) => {
      if (item.lineKey !== lineKey) return item;
      const nextQty = item.quantity + Number(delta || 0);
      return nextQty > 0 ? { ...item, quantity: nextQty } : null;
    })
    .filter(Boolean);

  return saveCart(nextCart);
}

export function removeCartItem(lineKey) {
  const currentCart = getCart();
  const nextCart = currentCart.filter((item) => item.lineKey !== lineKey);
  return saveCart(nextCart);
}

export function clearCart() {
  return saveCart([]);
}

/**
 * Recompute authoritative cart items and totals strictly from PROTOTYPE_PRODUCTS.
 */
export function calculateCartTotals(cartInput) {
  const rawCart = Array.isArray(cartInput) ? cartInput : getCart();
  const items = [];

  for (const cartItem of rawCart) {
    const product = PROTOTYPE_PRODUCTS.find((p) => p.sku === cartItem.sku);
    if (!product || !product.directCheckoutEnabled) continue;

    const variant = getProductVariant(product, cartItem.variantId);
    const unitPriceCents = getProductUnitPriceCents(product, variant ? variant.id : null);
    const quantity = Math.max(1, Math.floor(Number(cartItem.quantity) || 1));
    const lineTotalCents = unitPriceCents * quantity;
    const personalizationNote = (cartItem.personalizationNote || '').trim();

    items.push({
      lineKey: cartItem.lineKey || buildLineKey(product.sku, variant ? variant.id : null, personalizationNote),
      sku: product.sku,
      productId: product.productId,
      title: product.title,
      imageUrl: (variant && variant.imageUrl) || product.imageUrl,
      variantId: variant ? variant.id : null,
      variantLabel: variant ? variant.label : null,
      personalizationNote,
      quantity,
      unitPriceCents,
      lineTotalCents,
      leadTimeText: product.leadTimeText,
      inventoryType: product.inventoryType,
    });
  }

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotalCents = items.reduce((sum, item) => sum + item.lineTotalCents, 0);
  const shippingCents =
    subtotalCents === 0
      ? 0
      : subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS
      ? 0
      : FLAT_SHIPPING_CENTS;
  const freeShippingRemainingCents = Math.max(0, FREE_SHIPPING_THRESHOLD_CENTS - subtotalCents);
  const taxCents = Math.round(subtotalCents * ESTIMATED_TAX_RATE);
  const grandTotalCents = subtotalCents + shippingCents + taxCents;

  return {
    items,
    itemCount,
    subtotalCents,
    shippingCents,
    freeShippingRemainingCents,
    taxCents,
    grandTotalCents,
  };
}

function saveOrders(orders) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    dispatchPrototypeUpdate({ scope: 'orders' });
  }
  return orders;
}

export function getOrders() {
  if (typeof window === 'undefined') return buildSeedOrders();
  cleanupLegacyKeys();
  const raw = window.localStorage.getItem(ORDERS_STORAGE_KEY);
  if (raw === null) {
    const seeded = buildSeedOrders();
    window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }
  const parsed = safeParseJson(raw, null);
  if (!Array.isArray(parsed)) {
    const seeded = buildSeedOrders();
    window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }
  return [...parsed].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function generateOrderId() {
  const randomSuffix = Math.random().toString(36).substring(2, 7).toUpperCase();
  const timeCode = Date.now().toString().slice(-4);
  return `ord_TR${timeCode}${randomSuffix}`;
}

export function createSimulatedOrder({ customerName, customerEmail, shippingAddress, cart }) {
  const totals = calculateCartTotals(cart);
  if (totals.items.length === 0) {
    throw new Error('Cannot create an order with an empty cart.');
  }

  const nowIso = new Date().toISOString();
  const orderId = generateOrderId();

  const newOrder = {
    orderId,
    stripeSessionId: `cs_demo_${orderId}`,
    createdAt: nowIso,
    status: 'paid',
    paymentStatus: 'paid',
    fulfillmentStatus: 'unfulfilled',
    paymentMethodSummary: 'Visa •••• 4242',
    customerName: (customerName || 'Guest Customer').trim(),
    customerEmail: (customerEmail || 'guest@example.com').trim(),
    shippingAddress: {
      line1: (shippingAddress?.line1 || '').trim(),
      line2: (shippingAddress?.line2 || '').trim(),
      city: (shippingAddress?.city || '').trim(),
      state: (shippingAddress?.state || '').trim().toUpperCase(),
      postalCode: (shippingAddress?.postalCode || '').trim(),
      country: shippingAddress?.country || 'US',
    },
    items: totals.items,
    subtotalCents: totals.subtotalCents,
    shippingCents: totals.shippingCents,
    taxCents: totals.taxCents,
    grandTotalCents: totals.grandTotalCents,
    trackingInfo: null,
    fulfillmentEvents: [
      {
        id: `evt_${Date.now()}`,
        type: 'payment_confirmed',
        label: 'Stripe Checkout payment confirmed',
        note:
          totals.shippingCents === 0
            ? 'Card •••• 4242 · Free US shipping applied'
            : 'Card •••• 4242 · Standard US shipping',
        timestamp: nowIso,
      },
    ],
  };

  const existingOrders = getOrders();
  saveOrders([newOrder, ...existingOrders]);
  return newOrder;
}

export function createSimulatedB2BOrder({
  quoteId,
  companyName,
  customerName,
  customerEmail,
  shippingAddress,
  lineItems,
  subtotalCents,
  shippingCents,
  taxCents,
  amountDueCents,
  balanceRemainingCents = 0,
  paymentSchedule = 'FULL',
  allowAchBankTransfer = true,
  taxExempt = false,
  taxExemptCertificateId = '',
  paymentLinkUrl = '',
}) {
  if (!Array.isArray(lineItems) || lineItems.length === 0) {
    throw new Error('Cannot create a B2B order without line items.');
  }

  const nowIso = new Date().toISOString();
  const orderId = generateOrderId();
  const displayCustomer = companyName
    ? `${customerName} (${companyName})`
    : customerName || 'B2B Client';

  const items = lineItems.map((item, idx) => {
    const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const unitPriceCents = Math.max(0, Math.round(Number(item.unitAmountCents) || 0));
    return {
      lineKey: `B2B-${quoteId || 'CUSTOM'}::item-${idx + 1}::`,
      sku: `B2B-${quoteId || 'CUSTOM'}`,
      productId: `b2b_${quoteId || 'custom'}_${idx + 1}`,
      title: item.description,
      imageUrl: '',
      variantId: 'custom-b2b',
      variantLabel: paymentSchedule === 'DEPOSIT_50' ? 'B2B Custom (50% Deposit Paid)' : 'B2B Custom Order',
      personalizationNote:
        balanceRemainingCents > 0
          ? `Quote ${quoteId} · 50% deposit paid; remaining balance $${(balanceRemainingCents / 100).toFixed(2)}`
          : `Quote ${quoteId} · Paid in full`,
      quantity: qty,
      unitPriceCents,
      lineTotalCents: qty * unitPriceCents,
      leadTimeText: 'Custom B2B production',
    };
  });

  const paymentMethodSummary = allowAchBankTransfer
    ? 'ACH Direct Debit •••• 6789 (0.8%, $5 cap)'
    : 'Corporate Visa •••• 4242';

  const noteParts = [
    `B2B Quote ${quoteId}`,
    paymentSchedule === 'DEPOSIT_50' ? '50% Deposit Collected' : '100% Paid Upfront',
    taxExempt
      ? `Tax-Exempt${taxExemptCertificateId ? ` (${taxExemptCertificateId})` : ''}`
      : 'Stripe Tax Applied',
    paymentLinkUrl ? `Link: ${paymentLinkUrl}` : null,
  ].filter(Boolean);

  const newOrder = {
    orderId,
    stripeSessionId: `plink_demo_${orderId}`,
    createdAt: nowIso,
    status: 'paid',
    paymentStatus: 'paid',
    fulfillmentStatus: 'unfulfilled',
    isB2B: true,
    quoteId,
    paymentMethodSummary,
    customerName: displayCustomer,
    customerEmail: (customerEmail || 'b2b@example.com').trim(),
    shippingAddress: {
      line1: (shippingAddress?.line1 || '100 Commerce Blvd').trim(),
      line2: (shippingAddress?.line2 || '').trim(),
      city: (shippingAddress?.city || 'Austin').trim(),
      state: (shippingAddress?.state || 'TX').trim().toUpperCase(),
      postalCode: (shippingAddress?.postalCode || '78701').trim(),
      country: shippingAddress?.country || 'US',
    },
    items,
    subtotalCents,
    shippingCents,
    taxCents,
    grandTotalCents: amountDueCents,
    trackingInfo: null,
    fulfillmentEvents: [
      {
        id: `evt_${Date.now()}`,
        type: 'payment_confirmed',
        label: 'B2B Stripe Payment Link paid',
        note: noteParts.join(' · '),
        timestamp: nowIso,
      },
    ],
  };

  const existingOrders = getOrders();
  saveOrders([newOrder, ...existingOrders]);
  return newOrder;
}

export function updateOrderStatus(orderId, action, payload = {}) {
  const orders = getOrders();
  const nowIso = new Date().toISOString();
  let updatedOrder = null;

  const nextOrders = orders.map((order) => {
    if (order.orderId !== orderId) return order;

    const events = Array.isArray(order.fulfillmentEvents) ? [...order.fulfillmentEvents] : [];

    if (action === 'mark_processing') {
      updatedOrder = {
        ...order,
        fulfillmentStatus: 'processing',
        fulfillmentEvents: [
          ...events,
          {
            id: `evt_${Date.now()}`,
            type: 'mark_processing',
            label: 'Started packing order',
            note: payload.note?.trim() || 'Order moved to packing',
            timestamp: nowIso,
          },
        ],
      };
      return updatedOrder;
    }

    if (action === 'mark_shipped') {
      const carrier = (payload.carrier || '').trim();
      const trackingNumber = (payload.trackingNumber || '').trim();
      if (!carrier || !trackingNumber) {
        throw new Error('Carrier and tracking number are required to mark an order shipped.');
      }
      const note = (payload.note || '').trim();
      updatedOrder = {
        ...order,
        fulfillmentStatus: 'shipped',
        trackingInfo: {
          carrier,
          trackingNumber,
          note,
          shippedAt: nowIso,
        },
        fulfillmentEvents: [
          ...events,
          {
            id: `evt_${Date.now()}`,
            type: 'mark_shipped',
            label: `Shipped via ${carrier}`,
            note: note
              ? `Tracking #${trackingNumber} · ${note}`
              : `Tracking #${trackingNumber}`,
            timestamp: nowIso,
          },
        ],
      };
      return updatedOrder;
    }

    if (action === 'mark_delivered') {
      updatedOrder = {
        ...order,
        fulfillmentStatus: 'delivered',
        status: 'completed',
        fulfillmentEvents: [
          ...events,
          {
            id: `evt_${Date.now()}`,
            type: 'mark_delivered',
            label: 'Marked delivered',
            note: payload.note?.trim() || 'Package confirmed delivered to customer',
            timestamp: nowIso,
          },
        ],
      };
      return updatedOrder;
    }

    if (action === 'simulate_refund') {
      updatedOrder = {
        ...order,
        paymentStatus: 'refunded',
        status: 'refunded',
        fulfillmentStatus: 'cancelled',
        fulfillmentEvents: [
          ...events,
          {
            id: `evt_${Date.now()}`,
            type: 'simulate_refund',
            label: 'Refund issued via Stripe',
            note: payload.note?.trim() || 'Full refund processed to card •••• 4242',
            timestamp: nowIso,
          },
        ],
      };
      return updatedOrder;
    }

    return order;
  });

  if (updatedOrder) {
    saveOrders(nextOrders);
  }
  return updatedOrder;
}

export function resetPrototypeStore() {
  const seeded = buildSeedOrders();
  if (typeof window !== 'undefined') {
    cleanupLegacyKeys();
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify([]));
    window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(seeded));
    dispatchPrototypeUpdate({ scope: 'reset' });
  }
  return { cart: [], orders: seeded };
}

export function findOrderForLookup(orderId, email) {
  const cleanId = (orderId || '').trim().toLowerCase();
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanId || !cleanEmail) return null;

  const orders = getOrders();
  return (
    orders.find(
      (order) =>
        order.orderId.toLowerCase() === cleanId &&
        order.customerEmail.toLowerCase() === cleanEmail
    ) || null
  );
}

const recentClientErrors = [];
let errorListenersRegistered = false;

export function registerDiagnosticErrorListeners() {
  if (typeof window === 'undefined' || errorListenersRegistered) return;
  errorListenersRegistered = true;

  window.addEventListener('error', (event) => {
    recentClientErrors.push({
      type: 'error',
      message: event?.message || 'Unknown script error',
      timestamp: new Date().toISOString(),
    });
    if (recentClientErrors.length > 5) recentClientErrors.shift();
  });

  window.addEventListener('unhandledrejection', (event) => {
    recentClientErrors.push({
      type: 'unhandledrejection',
      message: String(event?.reason || 'Unhandled promise rejection'),
      timestamp: new Date().toISOString(),
    });
    if (recentClientErrors.length > 5) recentClientErrors.shift();
  });
}

export function getRecentDiagnosticErrors() {
  return [...recentClientErrors];
}
