import { formatCsvRow } from './sanitize.js';

/**
 * Formula-safe Accounting CSV exporter for Triya Admin (TDD v2.1 §5.2 & §9 M4).
 * - Neutralizes CSV formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`).
 * - Strictly omits buyer & gift recipient street addresses for privacy.
 * - Includes estimated Stripe processing fee (2.9% + $0.30) and net payout column.
 */
export function buildAccountingCsv(orders = []) {
  const header = formatCsvRow([
    'Order Number',
    'Paid Date (UTC)',
    'Payment Status',
    'Fulfillment Status',
    'Customer Name',
    'Destination State',
    'Subtotal USD',
    'Shipping USD',
    'Tax USD',
    'Discount USD',
    'Grand Total USD',
    'Refunded USD',
    'Est. Stripe Fee USD',
    'Est. Net Payout USD',
  ]);

  const rows = orders.map((order) => {
    const grand = order.grandTotalCents || 0;
    const refunded = order.refundedCents || 0;
    const stripeFeeCents = grand > 0 ? Math.round(grand * 0.029) + 30 : 0;
    const netCents = Math.max(0, grand - refunded - stripeFeeCents);
    const paidIso =
      order.paidAt instanceof Date
        ? order.paidAt.toISOString()
        : typeof order.paidAt?.toDate === 'function'
        ? order.paidAt.toDate().toISOString()
        : String(order.paidAt || '');

    return formatCsvRow([
      order.orderNumber || '',
      paidIso,
      order.paymentStatus || '',
      order.fulfillmentStatus || '',
      order.customerName || '',
      order.gift ? 'GIFT' : order.shippingAddress?.state || '',
      ((order.subtotalCents || 0) / 100).toFixed(2),
      ((order.shippingCents || 0) / 100).toFixed(2),
      ((order.taxCents || 0) / 100).toFixed(2),
      ((order.discountCents || 0) / 100).toFixed(2),
      (grand / 100).toFixed(2),
      (refunded / 100).toFixed(2),
      (stripeFeeCents / 100).toFixed(2),
      (netCents / 100).toFixed(2),
    ]);
  });

  return [header, ...rows].join('\n');
}
