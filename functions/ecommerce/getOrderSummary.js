import { CheckoutIntentStatus } from '../shared/schemas/enums.js';

function toEpochMs(value) {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Date.parse(value);
  if (typeof value.toDate === 'function') return value.toDate().getTime();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  return 0;
}

function toIsoOrNull(value) {
  const ms = toEpochMs(value);
  return Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString() : null;
}

/**
 * Pure, dependency-injected `getOrderSummary` handler (TDD v2.1 §4).
 * - Returns `{ status: 'confirming' }` if checkout intent is still `OPEN`.
 * - Returns `410 Gone` if more than 24h have elapsed since `paidAt` (`receiptAccessExpiresAt`).
 * - Returns sanitized receipt ONLY (never street address, email, phone, or Stripe internals).
 */
export async function handleGetOrderSummary({ sessionId, db, nowMs = Date.now() }) {
  const cleanSessionId = typeof sessionId === 'string' ? sessionId.trim() : '';
  if (!cleanSessionId || !cleanSessionId.startsWith('cs_')) {
    return { statusCode: 400, body: { error: 'Valid session_id is required' } };
  }

  const orderSnap = await db
    .collection('orders')
    .where('stripeSessionId', '==', cleanSessionId)
    .limit(1)
    .get();

  if (!orderSnap.empty) {
    const order = orderSnap.docs[0].data();
    const expiresMs = toEpochMs(order.receiptAccessExpiresAt);

    // Fail closed if receiptAccessExpiresAt is missing, invalid, or elapsed
    if (!Number.isFinite(expiresMs) || expiresMs <= 0 || nowMs > expiresMs) {
      return {
        statusCode: 410,
        headers: { 'Referrer-Policy': 'no-referrer' },
        body: {
          status: 'expired',
          error: 'This receipt link has expired after 24 hours. Please use Order Lookup.',
          lookupPath: '/order/lookup',
        },
      };
    }

    const firstName = String(order.customerName || '').trim().split(/\s+/)[0] || 'Customer';
    const isGift = Boolean(order.gift?.isGift === true || (order.gift && order.gift.isGift !== false));

    return {
      statusCode: 200,
      headers: { 'Referrer-Policy': 'no-referrer' },
      body: {
        status: 'confirmed',
        orderNumber: order.orderNumber,
        paymentStatus: order.paymentStatus,
        fulfillmentStatus: order.fulfillmentStatus,
        customerFirstName: firstName,
        shippingCity: isGift ? null : order.shippingAddress?.city || '',
        shippingState: isGift ? null : order.shippingAddress?.state || '',
        isGift,
        currency: order.currency,
        subtotalCents: order.subtotalCents,
        shippingCents: order.shippingCents,
        taxCents: order.taxCents,
        discountCents: order.discountCents,
        grandTotalCents: order.grandTotalCents,
        paidAt: toIsoOrNull(order.paidAt),
        createdAt: toIsoOrNull(order.createdAt),
        shippingTier: order.shippingTier || 'STANDARD',
        items: (order.items || []).map((item) => ({
          sku: item.sku,
          title: item.title,
          imageUrl: item.imageUrl,
          variantLabel: item.variantLabel,
          personalizationNote: item.personalizationNote || null,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
          lineTotalCents: item.lineTotalCents,
          isFinalSale: Boolean(item.isFinalSale),
          ...(item.fulfillmentMode ? { fulfillmentMode: item.fulfillmentMode } : {}),
        })),
      },
    };
  }

  // Webhook may not have finished yet — check checkout_intents
  const intentSnap = await db
    .collection('checkout_intents')
    .where('stripeSessionId', '==', cleanSessionId)
    .limit(1)
    .get();

  if (!intentSnap.empty) {
    const intent = intentSnap.docs[0].data();
    if (intent.status === CheckoutIntentStatus.OPEN) {
      return {
        statusCode: 200,
        headers: { 'Referrer-Policy': 'no-referrer' },
        body: { status: 'confirming' },
      };
    }
  }

  return {
    statusCode: 404,
    headers: { 'Referrer-Policy': 'no-referrer' },
    body: { status: 'not_found', error: 'Order summary not found' },
  };
}
