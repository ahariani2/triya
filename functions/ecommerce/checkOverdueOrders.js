import { FulfillmentStatus } from '../../shared/schemas/enums.js';
import { ADMIN_ALERT_EMAIL, FROM_ADDRESS } from './emailTemplates.js';
import { escapeHtml } from '../../shared/utils/sanitize.js';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

/**
 * Daily FTC 16 CFR 435 overdue-order scanner (`checkOverdueOrders`, TDD v2.1 §4).
 * Finds paid orders in `NEW` or `PACKED` whose `promisedShipByDate <= now + 24h`
 * and alerts Trisha so she can ship or send an FTC-compliant delay notice.
 */
export async function handleCheckOverdueOrders({
  db,
  sendEmail = null,
  nowMs = Date.now(),
}) {
  const cutoffDate = new Date(nowMs + TWENTY_FOUR_HOURS_MS);

  const [newSnap, packedSnap] = await Promise.all([
    db
      .collection('orders')
      .where('fulfillmentStatus', '==', FulfillmentStatus.NEW)
      .where('promisedShipByDate', '<=', cutoffDate)
      .get(),
    db
      .collection('orders')
      .where('fulfillmentStatus', '==', FulfillmentStatus.PACKED)
      .where('promisedShipByDate', '<=', cutoffDate)
      .get(),
  ]);

  const overdueOrders = [...newSnap.docs, ...packedSnap.docs].map((d) => ({
    orderId: d.id,
    orderNumber: d.data().orderNumber,
    fulfillmentStatus: d.data().fulfillmentStatus,
    promisedShipByDate: d.data().promisedShipByDate,
  }));

  let alertSent = false;
  if (overdueOrders.length > 0 && typeof sendEmail === 'function') {
    const dayKey = new Date(nowMs).toISOString().slice(0, 10);
    const listHtml = overdueOrders
      .map((o) => `<li><strong>${escapeHtml(o.orderNumber)}</strong> (${escapeHtml(o.fulfillmentStatus)})</li>`)
      .join('');
    await sendEmail({
      from: FROM_ADDRESS,
      to: ADMIN_ALERT_EMAIL,
      subject: `[FTC Ship-By Reminder] ${overdueOrders.length} order(s) due within 24h`,
      headers: { 'Idempotency-Key': `ftc_overdue_alert_${dayKey}` },
      html: `<p>The following orders are approaching their promised ship-by window:</p><ul>${listHtml}</ul><p>Please ship or send a 1-click FTC delay notice from Triya Admin.</p>`,
    });
    alertSent = true;
  }

  return {
    overdueCount: overdueOrders.length,
    overdueOrderIds: overdueOrders.map((o) => o.orderId),
    alertSent,
  };
}
