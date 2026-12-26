import { z } from 'zod';
import { FulfillmentStatus } from '../shared/schemas/enums.js';
import { assertVerifiedAdmin } from './adminAuth.js';
import { defaultLogger, deriveErrorCode, logLifecycle } from './logger.js';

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
 * - Checks `amountCents <= grandTotalCents - refundedCents - pendingRefundCents` inside a Firestore transaction.
 * - Reserves `pendingRefundKeys` + `pendingRefundCents` BEFORE calling Stripe to prevent concurrent over-refund races.
 * - Calls `stripe.refunds.create()` with the client UUID `idempotencyKey`; rolls back lock & `pendingRefundCents` if Stripe throws.
 * - Only restocks non-personalized `IN_STOCK` variants AFTER `stripe.refunds.create()` succeeds.
 */
export async function handleAdminIssueRefund({
  authToken,
  body,
  db,
  stripe,
  logger = defaultLogger,
  nowMs = Date.now(),
}) {
  const startMs = Date.now();
  const requestedOrderId = typeof body?.orderId === 'string' ? body.orderId.trim() : undefined;

  try {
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
      return { alreadyLocked: true, order, shouldRestock: false };
    }

    const refundedCents = order.refundedCents || 0;
    const pendingRefundCents = order.pendingRefundCents || 0;
    const remainingCents = order.grandTotalCents - refundedCents - pendingRefundCents;
    if (amountCents > remainingCents) {
      const err = new Error(
        `Refund amount (${amountCents}) exceeds remaining refundable balance (${remainingCents})`
      );
      err.statusCode = 409;
      throw err;
    }

    const isFullRefund =
      refundedCents === 0 && pendingRefundCents === 0 && amountCents === order.grandTotalCents;
    const isPreShip =
      order.fulfillmentStatus === FulfillmentStatus.NEW ||
      order.fulfillmentStatus === FulfillmentStatus.PACKED;
    const shouldRestock = isFullRefund && isPreShip && restockInventory !== false;

    tx.update(orderRef, {
      pendingRefundKeys: [...pendingKeys, idempotencyKey],
      pendingRefundCents: pendingRefundCents + amountCents,
      updatedAt: nowDate,
    });

    return { alreadyLocked: false, order, shouldRestock };
  });

  if (lockResult.alreadyLocked) {
    logLifecycle(logger, {
      fn: 'adminIssueRefund',
      outcome: 'duplicate',
      durationMs: Date.now() - startMs,
      orderId,
    });
    return {
      statusCode: 200,
      body: { ok: true, duplicate: true, orderId, idempotencyKey },
    };
  }

  let refund;
  try {
    refund = await stripe.refunds.create(
      {
        payment_intent: lockResult.order.stripePaymentIntentId,
        amount: amountCents,
        reason,
        metadata: {
          orderId,
          orderNumber: lockResult.order.orderNumber,
          idempotencyKey,
        },
      },
      { idempotencyKey }
    );
  } catch (stripeErr) {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(orderRef);
      if (!snap.exists) return;
      const current = snap.data();
      const currentKeys = current.pendingRefundKeys || [];
      if (!currentKeys.includes(idempotencyKey)) return;
      tx.update(orderRef, {
        pendingRefundKeys: currentKeys.filter((k) => k !== idempotencyKey),
        pendingRefundCents: Math.max(0, (current.pendingRefundCents || 0) - amountCents),
        updatedAt: new Date(nowMs),
      });
    });
    throw stripeErr;
  }

  let restockedSkus = [];
  if (lockResult.shouldRestock) {
    restockedSkus = await db.runTransaction(async (tx) => {
      const uniqueSkus = [...new Set((lockResult.order.items || []).map((i) => i.sku))];
      const productVariants = new Map();
      for (const sku of uniqueSkus) {
        const pSnap = await tx.get(db.collection('products').doc(sku));
        if (pSnap.exists) {
          const rawProduct = pSnap.data();
          const variants = (rawProduct.directCheckout?.variants || []).map((v) => ({
            ...v,
            ...(v.fulfillment ? { fulfillment: { ...v.fulfillment } } : {}),
          }));
          productVariants.set(sku, variants);
        }
      }

      const dirtySkus = new Set();
      const restocked = [];
      for (const item of lockResult.order.items || []) {
        const shouldRestockItem =
          restockInventory === true || (!item.personalizationNote && !item.isFinalSale);
        if (!shouldRestockItem) continue;

        const variants = productVariants.get(item.sku);
        const variant = variants?.find((v) => v.id === item.variantId);
        if (variant?.fulfillment?.mode === 'IN_STOCK') {
          variant.fulfillment.stockCount += item.quantity;
          dirtySkus.add(item.sku);
          restocked.push(`${item.sku}/${item.variantId}`);
        }
      }

      for (const sku of dirtySkus) {
        tx.update(db.collection('products').doc(sku), {
          'directCheckout.variants': productVariants.get(sku),
          updatedAt: nowDate,
        });
      }

      return restocked;
    });
  }

  logLifecycle(logger, {
    fn: 'adminIssueRefund',
    outcome: 'ok',
    durationMs: Date.now() - startMs,
    orderId,
    refundId: refund.id,
    amountCents,
    restockedCount: restockedSkus.length,
  });

  return {
    statusCode: 200,
    body: {
      ok: true,
      duplicate: false,
      orderId,
      refundId: refund.id,
      amountCents,
      restockedSkus,
    },
  };
  } catch (err) {
    const statusCode = err?.statusCode;
    const outcome = statusCode === 409 ? 'conflict' : statusCode && statusCode < 500 ? 'rejected' : 'error';
    logLifecycle(logger, {
      fn: 'adminIssueRefund',
      outcome,
      durationMs: Date.now() - startMs,
      ...(requestedOrderId ? { orderId: requestedOrderId } : {}),
      errorCode: deriveErrorCode(err),
    });
    throw err;
  }
}
