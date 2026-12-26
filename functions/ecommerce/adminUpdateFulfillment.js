import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { FulfillmentStatus, ShippingCarrierSchema } from '../shared/schemas/enums.js';
import { buildTrackingUrl } from '../shared/utils/sanitize.js';
import { assertValidFulfillmentTransition } from '../shared/utils/stateMachine.js';
import { assertVerifiedAdmin } from './adminAuth.js';
import {
  buildBuyerOrderShippedEmail,
  buildBuyerRefundOrDelayEmail,
} from './emailTemplates.js';
import { defaultLogger, deriveErrorCode, logLifecycle } from './logger.js';

const UpdateFulfillmentRequestSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('MARK_PACKED'),
      orderId: z.string().trim().min(1),
      note: z.string().trim().max(500).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('ADD_SHIPMENT'),
      orderId: z.string().trim().min(1),
      carrier: ShippingCarrierSchema,
      trackingNumber: z.string().trim().min(5).max(64),
      itemSkus: z.array(z.string().trim().min(2)).min(1).optional(),
      note: z.string().trim().max(500).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('MARK_DELIVERED'),
      orderId: z.string().trim().min(1),
      note: z.string().trim().max(500).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('SEND_DELAY_NOTICE'),
      orderId: z.string().trim().min(1),
      revisedShipDate: z.string().trim().min(4).max(64),
      note: z.string().trim().max(500).optional(),
    })
    .strict(),
]);

/**
 * Pure, dependency-injected `adminUpdateFulfillment` handler (TDD v2.1 §3 & §4).
 */
export async function handleAdminUpdateFulfillment({
  authToken,
  body,
  db,
  sendEmail = null,
  logger = defaultLogger,
  nowMs = Date.now(),
}) {
  const startMs = Date.now();
  const requestedOrderId = typeof body?.orderId === 'string' ? body.orderId.trim() : undefined;

  try {
    const admin = assertVerifiedAdmin(authToken);
    const parsed = UpdateFulfillmentRequestSchema.safeParse(body);
    if (!parsed.success) {
      const err = new Error('Invalid fulfillment update payload');
      err.statusCode = 400;
      err.details = parsed.error.issues;
      throw err;
    }

    const req = parsed.data;
    const nowDate = new Date(nowMs);
    const orderRef = db.collection('orders').doc(req.orderId);

  const txResult = await db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) {
      const err = new Error(`Order not found: ${req.orderId}`);
      err.statusCode = 404;
      throw err;
    }

    const order = snap.data();

    if (req.action === 'SEND_DELAY_NOTICE') {
      if (
        order.fulfillmentStatus !== FulfillmentStatus.NEW &&
        order.fulfillmentStatus !== FulfillmentStatus.PACKED
      ) {
        const err = new Error(
          `Delay notice is only allowed for NEW or PACKED orders (current: ${order.fulfillmentStatus})`
        );
        err.statusCode = 409;
        throw err;
      }

      const nextEvents = [
        ...(order.fulfillmentEvents || []),
        {
          type: 'DELAY_NOTICED',
          label: `FTC delay notice sent (revised ship date: ${req.revisedShipDate})`,
          ...(req.note ? { note: req.note } : {}),
          actor: admin.email,
          at: nowMs,
        },
      ];
      tx.update(orderRef, {
        delayNoticeSentAt: nowDate,
        fulfillmentEvents: nextEvents,
        updatedAt: nowDate,
      });
      return { order, action: req.action, shipment: null };
    }

    if (req.action === 'MARK_PACKED') {
      assertValidFulfillmentTransition({
        paymentStatus: order.paymentStatus,
        currentStatus: order.fulfillmentStatus,
        targetStatus: FulfillmentStatus.PACKED,
      });

      tx.update(orderRef, {
        fulfillmentStatus: FulfillmentStatus.PACKED,
        fulfillmentEvents: [
          ...(order.fulfillmentEvents || []),
          {
            type: 'PACKED',
            label: 'Order packed and ready to ship',
            ...(req.note ? { note: req.note } : {}),
            actor: admin.email,
            at: nowMs,
          },
        ],
        updatedAt: nowDate,
      });
      return { order, action: req.action, shipment: null };
    }

    if (req.action === 'ADD_SHIPMENT') {
      assertValidFulfillmentTransition({
        paymentStatus: order.paymentStatus,
        currentStatus: order.fulfillmentStatus,
        targetStatus: FulfillmentStatus.SHIPPED,
        shipment: { carrier: req.carrier, trackingNumber: req.trackingNumber },
        action: req.action,
      });

      const shipmentId = `shp_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
      const trackingUrl = buildTrackingUrl(req.carrier, req.trackingNumber);
      const shipment = {
        shipmentId,
        carrier: req.carrier,
        trackingNumber: req.trackingNumber.trim(),
        trackingUrl: trackingUrl ?? null,
        ...(req.itemSkus ? { itemSkus: req.itemSkus } : {}),
        shippedAt: nowDate,
      };

      tx.update(orderRef, {
        fulfillmentStatus: FulfillmentStatus.SHIPPED,
        shipments: [...(order.shipments || []), shipment],
        fulfillmentEvents: [
          ...(order.fulfillmentEvents || []),
          {
            type: 'SHIPPED',
            label: `Shipped via ${req.carrier} (${shipment.trackingNumber})`,
            ...(req.note ? { note: req.note } : {}),
            actor: admin.email,
            at: nowMs,
          },
        ],
        updatedAt: nowDate,
      });
      return { order, action: req.action, shipment };
    }

    // MARK_DELIVERED
    assertValidFulfillmentTransition({
      paymentStatus: order.paymentStatus,
      currentStatus: order.fulfillmentStatus,
      targetStatus: FulfillmentStatus.DELIVERED,
    });

    const updatedShipments = (order.shipments || []).map((s) =>
      s.deliveredAt ? s : { ...s, deliveredAt: nowDate }
    );

    tx.update(orderRef, {
      fulfillmentStatus: FulfillmentStatus.DELIVERED,
      shipments: updatedShipments,
      fulfillmentEvents: [
        ...(order.fulfillmentEvents || []),
        {
          type: 'DELIVERED',
          label: 'Order marked delivered',
          ...(req.note ? { note: req.note } : {}),
          actor: admin.email,
          at: nowMs,
        },
      ],
      updatedAt: nowDate,
    });
    return { order, action: req.action, shipment: null };
  });

  if (typeof sendEmail === 'function') {
    if (txResult.action === 'ADD_SHIPMENT' && txResult.shipment) {
      await sendEmail(
        buildBuyerOrderShippedEmail(txResult.order, txResult.shipment, req.note || '')
      );
    } else if (txResult.action === 'SEND_DELAY_NOTICE') {
      const deterministicEventId = createHash('sha256')
        .update(req.revisedShipDate.trim())
        .digest('hex')
        .slice(0, 12);
      await sendEmail(
        buildBuyerRefundOrDelayEmail(txResult.order, {
          kind: 'delay',
          revisedShipDate: req.revisedShipDate,
          note: req.note || '',
          eventId: deterministicEventId,
        })
      );
    }
  }

  logLifecycle(logger, {
    fn: 'adminUpdateFulfillment',
    outcome: 'ok',
    durationMs: Date.now() - startMs,
    orderId: req.orderId,
    action: req.action,
  });

  return {
    statusCode: 200,
    body: {
      ok: true,
      orderId: req.orderId,
      action: req.action,
      ...(txResult.shipment ? { shipment: txResult.shipment } : {}),
    },
  };
  } catch (err) {
    const statusCode = err?.statusCode;
    const outcome = statusCode === 409 ? 'conflict' : statusCode && statusCode < 500 ? 'rejected' : 'error';
    logLifecycle(logger, {
      fn: 'adminUpdateFulfillment',
      outcome,
      durationMs: Date.now() - startMs,
      ...(requestedOrderId ? { orderId: requestedOrderId } : {}),
      errorCode: deriveErrorCode(err),
    });
    throw err;
  }
}
