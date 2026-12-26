import { CustomerCrmSchema } from '../shared/schemas/order.js';
import {
  buildAdminNewOrderAlertEmail,
  buildBuyerOrderConfirmationEmail,
} from './emailTemplates.js';
import { defaultLogger, deriveErrorCode, logLifecycle } from './logger.js';

/**
 * Pure, dependency-injected `onOrderCreated` trigger handler (TDD v2.1 §2.4 & §4).
 * - Idempotently upserts `customers/{emailHmac}` using `countedOrderIds` so retries never double-count.
 * - Never writes gift recipient `shippingAddress` into `customers/{emailHmac}`.
 * - Sends Buyer Order Confirmation + Trisha New-Order Alert with deterministic Idempotency-Key headers.
 * - Dispatches FCM push notification to tokens in `metadata/admin_devices`.
 */
export async function handleOnOrderCreated({
  order,
  db,
  sendEmail = null,
  sendFcm = null,
  adminBaseUrl = 'https://admin.triyadesigns.com',
  logger = defaultLogger,
  nowMs = Date.now(),
}) {
  const startMs = Date.now();
  const primarySku = Array.isArray(order?.items) ? order.items[0]?.sku : undefined;

  try {
    const nowDate = new Date(nowMs);
    const customerRef = db.collection('customers').doc(order.customerEmailHmac);

    const crmResult = await db.runTransaction(async (tx) => {
      const snap = await tx.get(customerRef);
      const existing = snap.exists ? snap.data() : null;
      const countedOrderIds = existing?.countedOrderIds || [];

      if (countedOrderIds.includes(order.orderId)) {
        return { alreadyCounted: true };
      }

      const nextCrm = CustomerCrmSchema.parse({
        emailHmac: order.customerEmailHmac,
        email: existing?.email || order.customerEmail,
        emailNormalized: order.customerEmailNormalized,
        name: existing?.name || order.customerName,
        ...(order.customerPhone || existing?.phone
          ? { phone: existing?.phone || order.customerPhone }
          : {}),
        orderCount: (existing?.orderCount || 0) + 1,
        lifetimeSpendCents: (existing?.lifetimeSpendCents || 0) + order.grandTotalCents,
        countedOrderIds: [...countedOrderIds, order.orderId],
        countedRefundIds: existing?.countedRefundIds || [],
        lastOrderAt: nowDate,
        createdAt: existing?.createdAt || nowDate,
        updatedAt: nowDate,
      });

      tx.set(customerRef, nextCrm);
      return { alreadyCounted: false, orderCount: nextCrm.orderCount };
    });

    let emailsSent = 0;
    if (typeof sendEmail === 'function') {
      await sendEmail(buildBuyerOrderConfirmationEmail(order));
      await sendEmail(buildAdminNewOrderAlertEmail(order, adminBaseUrl));
      emailsSent = 2;
    }

    let fcmSentCount = 0;
    if (typeof sendFcm === 'function') {
      const devicesSnap = await db.collection('metadata').doc('admin_devices').get();
      const rawTokens = devicesSnap.exists && Array.isArray(devicesSnap.data()?.tokens)
        ? devicesSnap.data().tokens
        : [];
      const tokens = rawTokens
        .map((t) => (typeof t === 'string' ? t.trim() : typeof t?.token === 'string' ? t.token.trim() : ''))
        .filter((t) => t.length > 0);

      if (tokens.length > 0) {
        await sendFcm({
          tokens,
          notification: {
            title: `New Order ${order.orderNumber}`,
            body: `${order.customerName} — $${(order.grandTotalCents / 100).toFixed(2)}`,
          },
          data: {
            orderId: order.orderId,
            orderNumber: order.orderNumber,
          },
        });
        fcmSentCount = tokens.length;
      }
    }

    logLifecycle(logger, {
      fn: 'onOrderCreated',
      outcome: crmResult.alreadyCounted ? 'duplicate' : 'ok',
      durationMs: Date.now() - startMs,
      orderId: order.orderId,
      ...(primarySku ? { sku: primarySku } : {}),
      emailsSent,
      fcmSentCount,
    });

    return {
      crmUpdated: !crmResult.alreadyCounted,
      emailsSent,
      fcmSentCount,
    };
  } catch (err) {
    logLifecycle(logger, {
      fn: 'onOrderCreated',
      outcome: 'error',
      durationMs: Date.now() - startMs,
      orderId: order?.orderId,
      ...(primarySku ? { sku: primarySku } : {}),
      errorCode: deriveErrorCode(err),
    });
    throw err;
  }
}
