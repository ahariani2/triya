import { createHmac, randomUUID } from 'node:crypto';
import {
  CheckoutIntentStatus,
  Currency,
  FulfillmentStatus,
  PaymentStatus,
} from '../shared/schemas/enums.js';
import { OrderDocSchema } from '../shared/schemas/order.js';
import { generateOrderNumber } from '../shared/utils/orderNumber.js';
import { buildBuyerRefundOrDelayEmail } from './emailTemplates.js';
import { defaultLogger, deriveErrorCode, logLifecycle } from './logger.js';

export const PROCESSED_EVENT_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 days
export const RECEIPT_ACCESS_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export function computeEmailHmac(normalizedEmail, pepper) {
  if (!pepper) {
    throw new Error('CRM_HMAC_PEPPER is required');
  }
  return createHmac('sha256', pepper).update(normalizedEmail).digest('hex');
}

/**
 * Parse max business days from leadTimeText (e.g. "Ships in 2–4 business days" -> 4).
 * Defaults conservatively to 5 business days if unparseable.
 */
export function parseMaxLeadBusinessDays(leadTimeText) {
  if (typeof leadTimeText !== 'string') return 5;
  const matches = leadTimeText.match(/\d+/g);
  if (!matches || matches.length === 0) return 5;
  return Math.max(...matches.map((n) => Number.parseInt(n, 10)));
}

export function addBusinessDays(startDate, businessDays) {
  const result = new Date(startDate.getTime());
  let remaining = Math.max(1, businessDays);
  while (remaining > 0) {
    result.setUTCDate(result.getUTCDate() + 1);
    const day = result.getUTCDay();
    if (day !== 0 && day !== 6) {
      remaining -= 1;
    }
  }
  return result;
}

/**
 * Pure, dependency-injected `stripeWebhook` handler (TDD v2.1 §4 & §6).
 * Executes signature verification and one atomic Firestore transaction per event.
 */
export async function handleStripeWebhook({
  rawBody,
  signature,
  webhookSecret,
  hmacPepper,
  db,
  stripe,
  sendRefundEmail = null,
  sendEmail = null,
  logger = defaultLogger,
  nowMs = Date.now(),
}) {
  const startMs = Date.now();

  if (!rawBody || !signature) {
    logLifecycle(logger, {
      fn: 'stripeWebhook',
      outcome: 'invalid',
      durationMs: Date.now() - startMs,
      errorCode: 'missing_signature',
    });
    return { statusCode: 400, body: { error: 'Missing webhook payload or signature' } };
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    logLifecycle(logger, {
      fn: 'stripeWebhook',
      outcome: 'rejected',
      durationMs: Date.now() - startMs,
      errorCode: 'invalid_signature',
    });
    return {
      statusCode: 400,
      body: { error: `Invalid Stripe signature: ${err?.message || 'verification failed'}` },
    };
  }

  const eventRef = db.collection('processed_stripe_events').doc(event.id);
  const nowDate = new Date(nowMs);
  const eventExpiresAt = new Date(nowMs + PROCESSED_EVENT_TTL_MS);

  let txResult;
  try {
    txResult = await db.runTransaction(async (tx) => {
    const existingEvent = await tx.get(eventRef);
    if (existingEvent.exists) {
      return { duplicate: true, handled: false, eventType: event.type };
    }

    // --- 1. checkout.session.completed ---
    if (event.type === 'checkout.session.completed') {
      const session = event.data?.object;
      const intentId = session?.metadata?.intentId;

      if (!session || session.payment_status !== 'paid') {
        tx.set(eventRef, {
          eventId: event.id,
          type: event.type,
          orderId: null,
          ignoredReason: 'unpaid_session',
          processedAt: nowDate,
          expiresAt: eventExpiresAt,
        });
        return { duplicate: false, handled: false, ignoredReason: 'unpaid_session' };
      }

      if ((session.currency || '').toLowerCase() !== 'usd') {
        throw new Error(`Unexpected currency: ${session.currency}`);
      }
      if (!intentId) {
        throw new Error('Missing intentId in Stripe session metadata');
      }

      const intentRef = db.collection('checkout_intents').doc(intentId);
      const intentSnap = await tx.get(intentRef);
      if (!intentSnap.exists) {
        throw new Error(`CheckoutIntent not found: ${intentId}`);
      }
      const intent = intentSnap.data();

      if (session.amount_subtotal !== intent.subtotalCents) {
        throw new Error(
          `Subtotal mismatch: stripe=${session.amount_subtotal} vs intent=${intent.subtotalCents}`
        );
      }

      // Check for out-of-order existing order by stripeSessionId
      const existingOrderSnap = await tx.get(
        db.collection('orders').where('stripeSessionId', '==', session.id).limit(1)
      );
      const existingOrderDoc = existingOrderSnap.empty ? null : existingOrderSnap.docs[0];

      // Read all unique products referenced by intent items before any writes
      const uniqueSkus = [...new Set(intent.items.map((item) => item.sku))];
      const productSnaps = new Map();
      for (const sku of uniqueSkus) {
        const snap = await tx.get(db.collection('products').doc(sku));
        if (snap.exists) {
          productSnaps.set(sku, snap);
        }
      }

      // Decrement per-variant stock and detect concurrent oversells
      let needsInventoryReview = false;
      const oversellNotes = [];
      let maxLeadDays = 2;

      const updatedProductVariants = new Map();
      for (const item of intent.items) {
        const snap = productSnaps.get(item.sku);
        if (!snap) continue;
        const rawProduct = snap.data();
        const variants =
          updatedProductVariants.get(item.sku) ||
          (rawProduct.directCheckout?.variants || []).map((v) => ({
            ...v,
            ...(v.fulfillment ? { fulfillment: { ...v.fulfillment } } : {}),
          }));
        const variant = variants.find((v) => v.id === item.variantId);
        if (variant) {
          maxLeadDays = Math.max(
            maxLeadDays,
            parseMaxLeadBusinessDays(variant.fulfillment?.leadTimeText)
          );
          if (variant.fulfillment?.mode === 'IN_STOCK') {
            if (variant.fulfillment.stockCount < item.quantity) {
              needsInventoryReview = true;
              oversellNotes.push(
                `${item.sku}/${item.variantId} (had ${variant.fulfillment.stockCount}, ordered ${item.quantity})`
              );
              variant.fulfillment.stockCount = 0;
            } else {
              variant.fulfillment.stockCount -= item.quantity;
            }
            updatedProductVariants.set(item.sku, variants);
          }
        }
      }

      const rawEmail = (session.customer_details?.email || '').trim();
      const normalizedEmail = rawEmail.toLowerCase();
      const emailHmac = computeEmailHmac(normalizedEmail, hmacPepper);
      const shippingDetails = session.shipping_details || {};
      const addr = shippingDetails.address || {};

      const existingOrderData = existingOrderDoc?.data();
      const orderId = existingOrderDoc
        ? existingOrderDoc.id
        : `ord_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
      const orderNumber = existingOrderDoc
        ? existingOrderData.orderNumber
        : generateOrderNumber({ year: nowDate.getUTCFullYear() });

      // Out-of-order protection: never overwrite REFUNDED or DISPUTED with PAID
      const existingPaymentStatus = existingOrderData?.paymentStatus;
      const resolvedPaymentStatus =
        existingPaymentStatus === PaymentStatus.REFUNDED ||
        existingPaymentStatus === PaymentStatus.DISPUTED
          ? existingPaymentStatus
          : PaymentStatus.PAID;

      const existingEvents = Array.isArray(existingOrderData?.fulfillmentEvents)
        ? existingOrderData.fulfillmentEvents
        : [];
      const fulfillmentEvents = [
        ...existingEvents,
        {
          type: 'PAID',
          label: 'Stripe Checkout payment confirmed',
          actor: 'stripe_webhook',
          at: nowMs,
        },
      ];
      if (needsInventoryReview) {
        fulfillmentEvents.push({
          type: 'OVERSELL_FLAGGED',
          label: 'Concurrent oversell detected — needs inventory review',
          note: oversellNotes.join('; '),
          actor: 'stripe_webhook',
          at: nowMs,
        });
      }

      const orderDoc = OrderDocSchema.parse({
        orderId,
        orderNumber,
        paymentStatus: resolvedPaymentStatus,
        fulfillmentStatus: existingOrderData?.fulfillmentStatus || FulfillmentStatus.NEW,
        customerEmail: rawEmail,
        customerEmailNormalized: normalizedEmail,
        customerEmailHmac: emailHmac,
        customerName: (session.customer_details?.name || shippingDetails.name || 'Customer').trim(),
        ...(session.customer_details?.phone
          ? { customerPhone: session.customer_details.phone.trim() }
          : {}),
        shippingAddress: {
          recipientName: (shippingDetails.name || session.customer_details?.name || 'Customer').trim(),
          line1: (addr.line1 || '').trim(),
          ...(addr.line2 ? { line2: addr.line2.trim() } : {}),
          city: (addr.city || '').trim(),
          state: (addr.state || '').trim().toUpperCase(),
          postalCode: (addr.postal_code || '').trim(),
          country: 'US',
        },
        currency: Currency.USD,
        subtotalCents: intent.subtotalCents,
        shippingCents: session.total_details?.amount_shipping ?? intent.shippingCents,
        taxCents: session.total_details?.amount_tax ?? 0,
        discountCents: session.total_details?.amount_discount ?? 0,
        grandTotalCents: session.amount_total,
        refundedCents: existingOrderData?.refundedCents ?? 0,
        ...(typeof existingOrderData?.pendingRefundCents === 'number'
          ? { pendingRefundCents: existingOrderData.pendingRefundCents }
          : {}),
        ...(Array.isArray(existingOrderData?.pendingRefundKeys)
          ? { pendingRefundKeys: existingOrderData.pendingRefundKeys }
          : {}),
        items: intent.items,
        ...(intent.gift ? { gift: intent.gift } : {}),
        tosAcceptedAt: nowDate,
        policyVersion: intent.policyVersion,
        promisedShipByDate: addBusinessDays(nowDate, maxLeadDays),
        shipments: existingOrderData?.shipments || [],
        fulfillmentEvents,
        needsInventoryReview: Boolean(existingOrderData?.needsInventoryReview) || needsInventoryReview,
        stripeSessionId: session.id,
        stripePaymentIntentId: String(session.payment_intent),
        ...(session.customer ? { stripeCustomerId: String(session.customer) } : {}),
        createdAt: existingOrderData?.createdAt || nowDate,
        paidAt: nowDate,
        updatedAt: nowDate,
        receiptAccessExpiresAt: new Date(nowMs + RECEIPT_ACCESS_TTL_MS),
      });

      // Perform all writes atomically
      for (const [sku, updatedVariants] of updatedProductVariants.entries()) {
        tx.update(db.collection('products').doc(sku), {
          'directCheckout.variants': updatedVariants,
          updatedAt: nowDate,
        });
      }
      tx.set(db.collection('orders').doc(orderId), orderDoc);
      tx.update(intentRef, { status: CheckoutIntentStatus.CONVERTED });
      tx.set(eventRef, {
        eventId: event.id,
        type: event.type,
        orderId,
        processedAt: nowDate,
        expiresAt: eventExpiresAt,
      });

      return {
        duplicate: false,
        handled: true,
        orderId,
        orderNumber,
        needsInventoryReview,
      };
    }

    // --- 2. checkout.session.expired ---
    if (event.type === 'checkout.session.expired') {
      const intentId = event.data?.object?.metadata?.intentId;
      if (intentId) {
        const intentRef = db.collection('checkout_intents').doc(intentId);
        const intentSnap = await tx.get(intentRef);
        if (intentSnap.exists && intentSnap.data().status === CheckoutIntentStatus.OPEN) {
          tx.update(intentRef, { status: CheckoutIntentStatus.EXPIRED });
        }
      }
      tx.set(eventRef, {
        eventId: event.id,
        type: event.type,
        orderId: null,
        processedAt: nowDate,
        expiresAt: eventExpiresAt,
      });
      return { duplicate: false, handled: true, expiredIntentId: intentId || null };
    }

    // --- 3. charge.refunded ---
    if (event.type === 'charge.refunded') {
      const charge = event.data?.object;
      const paymentIntentId = String(charge?.payment_intent || '');
      const orderQuerySnap = await tx.get(
        db.collection('orders').where('stripePaymentIntentId', '==', paymentIntentId).limit(1)
      );

      let updatedOrderId = null;
      let refundEmailPayload = null;
      if (!orderQuerySnap.empty) {
        const orderDocSnap = orderQuerySnap.docs[0];
        const order = orderDocSnap.data();
        updatedOrderId = orderDocSnap.id;

        const customerRef = order.customerEmailHmac
          ? db.collection('customers').doc(order.customerEmailHmac)
          : null;
        const customerSnap = customerRef ? await tx.get(customerRef) : null;

        const prevRefundedCents = order.refundedCents || 0;
        const refundedCents = Math.min(order.grandTotalCents, charge.amount_refunded ?? 0);
        const deltaRefundedCents = Math.max(0, refundedCents - prevRefundedCents);
        const nextPendingRefundCents = Math.max(
          0,
          (order.pendingRefundCents || 0) - deltaRefundedCents
        );
        const settledKeys = new Set(
          (charge.refunds?.data || [])
            .map((r) => r?.metadata?.idempotencyKey)
            .filter((k) => typeof k === 'string' && k.length > 0)
        );
        const existingPendingKeys = order.pendingRefundKeys || [];
        const nextPendingRefundKeys =
          nextPendingRefundCents === 0
            ? []
            : existingPendingKeys.filter((k) => !settledKeys.has(k));

        const isFullRefund = refundedCents >= order.grandTotalCents;
        const nextPaymentStatus =
          order.paymentStatus === PaymentStatus.DISPUTED
            ? PaymentStatus.DISPUTED
            : isFullRefund
            ? PaymentStatus.REFUNDED
            : PaymentStatus.PARTIALLY_REFUNDED;

        const isPreShip =
          order.fulfillmentStatus === FulfillmentStatus.NEW ||
          order.fulfillmentStatus === FulfillmentStatus.PACKED;
        const nextFulfillmentStatus =
          isFullRefund && isPreShip ? FulfillmentStatus.CANCELLED : order.fulfillmentStatus;

        const nextEvents = [
          ...(order.fulfillmentEvents || []),
          {
            type: 'REFUNDED',
            label: isFullRefund ? 'Full refund confirmed' : 'Partial refund confirmed',
            actor: 'stripe_webhook',
            at: nowMs,
          },
        ];
        if (nextFulfillmentStatus === FulfillmentStatus.CANCELLED && order.fulfillmentStatus !== FulfillmentStatus.CANCELLED) {
          nextEvents.push({
            type: 'CANCELLED',
            label: 'Order cancelled after pre-shipment full refund',
            actor: 'stripe_webhook',
            at: nowMs,
          });
        }

        tx.update(orderDocSnap.ref, {
          refundedCents,
          pendingRefundCents: nextPendingRefundCents,
          pendingRefundKeys: nextPendingRefundKeys,
          paymentStatus: nextPaymentStatus,
          fulfillmentStatus: nextFulfillmentStatus,
          fulfillmentEvents: nextEvents,
          updatedAt: nowDate,
        });

        if (customerSnap?.exists && deltaRefundedCents > 0) {
          const customer = customerSnap.data();
          const countedRefundIds = customer.countedRefundIds || [];
          if (!countedRefundIds.includes(event.id)) {
            tx.update(customerRef, {
              lifetimeSpendCents: Math.max(0, (customer.lifetimeSpendCents || 0) - deltaRefundedCents),
              countedRefundIds: [...countedRefundIds, event.id],
              updatedAt: nowDate,
            });
          }
        }

        if (order.customerEmail) {
          const emailRefundCents = deltaRefundedCents > 0 ? deltaRefundedCents : refundedCents;
          if (emailRefundCents > 0) {
            refundEmailPayload = buildBuyerRefundOrDelayEmail(order, {
              kind: 'refund',
              refundCents: emailRefundCents,
              eventId: event.id,
            });
          }
        }
      }

      tx.set(eventRef, {
        eventId: event.id,
        type: event.type,
        orderId: updatedOrderId,
        processedAt: nowDate,
        expiresAt: eventExpiresAt,
      });
      return { duplicate: false, handled: true, orderId: updatedOrderId, refundEmailPayload };
    }

    // --- 4. charge.dispute.created ---
    if (event.type === 'charge.dispute.created') {
      const dispute = event.data?.object;
      const paymentIntentId = String(dispute?.payment_intent || '');
      const orderQuerySnap = await tx.get(
        db.collection('orders').where('stripePaymentIntentId', '==', paymentIntentId).limit(1)
      );

      let updatedOrderId = null;
      if (!orderQuerySnap.empty) {
        const orderDocSnap = orderQuerySnap.docs[0];
        const order = orderDocSnap.data();
        updatedOrderId = orderDocSnap.id;

        tx.update(orderDocSnap.ref, {
          paymentStatus: PaymentStatus.DISPUTED,
          fulfillmentEvents: [
            ...(order.fulfillmentEvents || []),
            {
              type: 'DISPUTED',
              label: 'Stripe dispute opened — fulfillment locked',
              ...(dispute?.reason ? { note: `Reason: ${dispute.reason}` } : {}),
              actor: 'stripe_webhook',
              at: nowMs,
            },
          ],
          updatedAt: nowDate,
        });
      }

      tx.set(eventRef, {
        eventId: event.id,
        type: event.type,
        orderId: updatedOrderId,
        processedAt: nowDate,
        expiresAt: eventExpiresAt,
      });
      return { duplicate: false, handled: true, orderId: updatedOrderId };
    }

    // Unhandled event type — record and ack 200
    tx.set(eventRef, {
      eventId: event.id,
      type: event.type,
      orderId: null,
      processedAt: nowDate,
      expiresAt: eventExpiresAt,
    });
    return { duplicate: false, handled: false, eventType: event.type };
  });

  const { refundEmailPayload, ...publicTxResult } = txResult;
  const dispatchRefundEmail =
    typeof sendRefundEmail === 'function'
      ? sendRefundEmail
      : typeof sendEmail === 'function'
      ? sendEmail
      : null;
  if (dispatchRefundEmail && !publicTxResult.duplicate && refundEmailPayload) {
    await dispatchRefundEmail(refundEmailPayload);
  }

  logLifecycle(logger, {
    fn: 'stripeWebhook',
    outcome: publicTxResult.duplicate
      ? 'duplicate'
      : publicTxResult.handled
      ? 'ok'
      : 'ignored',
    durationMs: Date.now() - startMs,
    eventType: event.type,
    ...(publicTxResult.orderId ? { orderId: publicTxResult.orderId } : {}),
  });

  return { statusCode: 200, body: { received: true, ...publicTxResult } };
  } catch (err) {
    logLifecycle(logger, {
      fn: 'stripeWebhook',
      outcome: 'error',
      durationMs: Date.now() - startMs,
      eventType: event?.type,
      errorCode: deriveErrorCode(err),
    });
    throw err;
  }
}
