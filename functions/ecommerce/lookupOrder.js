import { z } from 'zod';
import { checkAndIncrementRateLimit } from './rateLimit.js';
import { defaultLogger, deriveErrorCode, logLifecycle } from './logger.js';

export const LookupOrderRequestSchema = z
  .object({
    orderNumber: z.string().trim().min(5).max(32),
    email: z.string().trim().email(),
  })
  .strict();

/**
 * Pure, dependency-injected `lookupOrder` handler (TDD v2.1 §4).
 * Enforces IP + per-orderNumber durable rate limits, returns sanitized status/shipments/items,
 * never exposes full street address, and masks recipient details on gift orders.
 */
export async function handleLookupOrder({
  body,
  clientIp = '0.0.0.0',
  db,
  logger = defaultLogger,
  nowMs = Date.now(),
}) {
  const startMs = Date.now();

  try {
    const parsed = LookupOrderRequestSchema.safeParse(body);
    if (!parsed.success) {
      logLifecycle(logger, {
        fn: 'lookupOrder',
        outcome: 'invalid',
        durationMs: Date.now() - startMs,
        errorCode: 'invalid_payload',
      });
      return { statusCode: 400, body: { error: 'Valid orderNumber and email are required' } };
    }

    const orderNumber = parsed.data.orderNumber.toUpperCase();
    const normalizedEmail = parsed.data.email.toLowerCase();

    const ipLimit = await checkAndIncrementRateLimit({
      db,
      namespace: 'lookup_ip',
      key: clientIp,
      limit: 20,
      nowMs,
    });
    if (!ipLimit.allowed) {
      logLifecycle(logger, {
        fn: 'lookupOrder',
        outcome: 'rate_limited',
        durationMs: Date.now() - startMs,
        errorCode: 'ip_rate_limit',
      });
      return { statusCode: 429, body: { error: 'Too many lookup requests. Please try again later.' } };
    }

    const orderLimit = await checkAndIncrementRateLimit({
      db,
      namespace: 'lookup_order',
      key: orderNumber,
      limit: 10,
      nowMs,
    });
    if (!orderLimit.allowed) {
      logLifecycle(logger, {
        fn: 'lookupOrder',
        outcome: 'rate_limited',
        durationMs: Date.now() - startMs,
        errorCode: 'order_rate_limit',
      });
      return { statusCode: 429, body: { error: 'Too many attempts for this order number.' } };
    }

    const snap = await db
      .collection('orders')
      .where('orderNumber', '==', orderNumber)
      .where('customerEmailNormalized', '==', normalizedEmail)
      .limit(1)
      .get();

    if (snap.empty) {
      logLifecycle(logger, {
        fn: 'lookupOrder',
        outcome: 'not_found',
        durationMs: Date.now() - startMs,
      });
      return { statusCode: 404, body: { error: 'Order not found' } };
    }

    const order = snap.docs[0].data();
    const isGift = Boolean(order.gift);

    logLifecycle(logger, {
      fn: 'lookupOrder',
      outcome: 'ok',
      durationMs: Date.now() - startMs,
      orderId: order.orderId || snap.docs[0].id,
    });

    return {
      statusCode: 200,
      body: {
        orderNumber: order.orderNumber,
        paymentStatus: order.paymentStatus,
        fulfillmentStatus: order.fulfillmentStatus,
        isGift,
        // Gift privacy: mask recipient city/state on gift orders; never expose street address
        destinationSummary: isGift
          ? 'Gift recipient (hidden for privacy)'
          : `${order.shippingAddress?.city || ''}, ${order.shippingAddress?.state || ''}`,
        shipments: (order.shipments || []).map((s) => ({
          shipmentId: s.shipmentId,
          carrier: s.carrier,
          trackingNumber: s.trackingNumber,
          trackingUrl: s.trackingUrl,
          shippedAt: s.shippedAt,
          deliveredAt: s.deliveredAt || null,
        })),
        items: (order.items || []).map((item) => ({
          sku: item.sku,
          title: item.title,
          imageUrl: item.imageUrl,
          variantLabel: item.variantLabel,
          quantity: item.quantity,
          lineTotalCents: item.lineTotalCents,
        })),
        subtotalCents: order.subtotalCents,
        shippingCents: order.shippingCents,
        taxCents: order.taxCents,
        grandTotalCents: order.grandTotalCents,
      },
    };
  } catch (err) {
    logLifecycle(logger, {
      fn: 'lookupOrder',
      outcome: 'error',
      durationMs: Date.now() - startMs,
      errorCode: deriveErrorCode(err),
    });
    throw err;
  }
}
