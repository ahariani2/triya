import { z } from 'zod';
import { FulfillmentStatus } from '../../shared/schemas/enums.js';
import { assertVerifiedAdmin } from './adminAuth.js';

const IssueRefundRequestSchema = z
  .object({
    orderId: z.string().trim().min(1),
    amountCents: z.number().int().positive(),
    idempotencyKey: z.string().trim().uuid('idempotencyKey must be a valid UUID'),
    restockInventory: z.boolean().optional(),
    reason: z.enum(['duplicate', 'fraudulent', 'requested_by_customer']).default('requested_by_customer'),
  })
  .strict();

/**
 * Pure, dependency-injected `adminIssueRefund` handler (TDD v2.1 §3, §4, §6 #6).
 * - Checks `amountCents <= grandTotalCents - refundedCents` inside a Firestore transaction.
 * - Records a pending refund lock keyed by client UUID to prevent concurrent double-refund clicks.
 * - Calls `stripe.refunds.create()` with the client UUID `idempotencyKey`.
 * - Optionally restocks non-personalized `IN_STOCK` variants atomically on pre-ship full refund.
 */
export async function handleAdminIssueRefund({
  authToken,
  body,
  db,
  stripe,
  nowMs = Date.now(),
}) {
  assertVerifiedAdmin(authToken);

  const parsed = IssueRefundRequestSchema.safeParse(body);
  if (!parsed.success) {
    const err = new Error('Invalid refund request payload');
    err.statusCode = 400;
    err.details = parsed.error.issues;
    throw err;
  }

  const { orderId, amountCents, idempotencyKey, restockInventory, reason } = parsed.data;
  const nowDate = new Date(nowMs);
  const orderRef = db.collection('orders').doc(orderId);

  const lockResult = await db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) {
      const err = new Error(`Order not found: ${orderId}`);
      err.statusCode = 404;
      throw err;
    }

    const order = snap.data();
    const pendingKeys = order.pendingRefundKeys || [];
    if (pendingKeys.includes(idempotencyKey)) {
      return { alreadyLocked: true, order, isFullRefund: false, isPreShip: false };
    }

    const remainingCents = order.grandTotalCents - (order.refundedCents || 0);
    if (amountCents > remainingCents) {
      const err = new Error(
        `Refund amount (${amountCents}) exceeds remaining refundable balance (${remainingCents})`
      );
      err.statusCode = 409;
      throw err;
    }

    const isFullRefund = amountCents === remainingCents && (order.refundedCents || 0) === 0;
    const isPreShip =
      order.fulfillmentStatus === FulfillmentStatus.NEW ||
      order.fulfillmentStatus === FulfillmentStatus.PACKED;

    // Restock non-personalized IN_STOCK variants on pre-ship full refund when enabled
    let restockedSkus = [];
    if (isFullRefund && isPreShip && restockInventory !== false) {
      const uniqueSkus = [...new Set((order.items || []).map((i) => i.sku))];
      const productSnaps = new Map();
      for (const sku of uniqueSkus) {
        const pSnap = await tx.get(db.collection('products').doc(sku));
        if (pSnap.exists) {
          productSnaps.set(sku, structuredClone(pSnap.data()));
        }
      }

      const dirtySkus = new Set();
      for (const item of order.items || []) {
        const shouldRestockItem =
          restockInventory === true || (!item.personalizationNote && !item.isFinalSale);
        if (!shouldRestockItem) continue;

        const product = productSnaps.get(item.sku);
        const variant = product?.directCheckout?.variants?.find((v) => v.id === item.variantId);
        if (variant?.fulfillment?.mode === 'IN_STOCK') {
          variant.fulfillment.stockCount += item.quantity;
          dirtySkus.add(item.sku);
          restockedSkus.push(`${item.sku}/${item.variantId}`);
        }
      }

      for (const sku of dirtySkus) {
        tx.set(db.collection('products').doc(sku), {
          ...productSnaps.get(sku),
          updatedAt: nowDate,
        });
      }
    }

    tx.update(orderRef, {
      pendingRefundKeys: [...pendingKeys, idempotencyKey],
      updatedAt: nowDate,
    });

    return { alreadyLocked: false, order, isFullRefund, isPreShip, restockedSkus };
  });

  if (lockResult.alreadyLocked) {
    return {
      statusCode: 200,
      body: { ok: true, duplicate: true, orderId, idempotencyKey },
    };
  }

  const refund = await stripe.refunds.create(
    {
      payment_intent: lockResult.order.stripePaymentIntentId,
      amount: amountCents,
      reason,
      metadata: { orderId, orderNumber: lockResult.order.orderNumber },
    },
    { idempotencyKey }
  );

  return {
    statusCode: 200,
    body: {
      ok: true,
      duplicate: false,
      orderId,
      refundId: refund.id,
      amountCents,
      restockedSkus: lockResult.restockedSkus,
    },
  };
}
