import { formatCurrencyCents } from '../shared/utils/money.js';
import { escapeHtml } from '../shared/utils/sanitize.js';
import { computeEstimatedDeliveryRange } from '../shared/utils/deliveryEstimate.js';

export const FROM_ADDRESS = 'Triya Designs <orders@triyadesigns.com>';
export const REPLY_TO_ADDRESS = 'support@triyadesigns.com';
export const ADMIN_ALERT_EMAIL = 'trisha@triyadesigns.com';
export const SUPPORT_ALERT_EMAIL = 'support@triyadesigns.com';

function renderItemsHtml(items = []) {
  return items
    .map((item) => {
      const noteHtml = item.personalizationNote
        ? `<div style="margin-top:4px;color:#92400E;font-size:12px;">Personalization: &ldquo;${escapeHtml(
            item.personalizationNote
          )}&rdquo;</div>`
        : '';
      return `<tr>
        <td style="padding:8px 0;border-bottom:1px solid #E9DEC4;">
          <strong>${escapeHtml(item.title)}</strong> (${escapeHtml(item.variantLabel)}) &times; ${Number(
            item.quantity
          )}
          ${noteHtml}
        </td>
        <td style="padding:8px 0;border-bottom:1px solid #E9DEC4;text-align:right;white-space:nowrap;">
          ${escapeHtml(formatCurrencyCents(item.lineTotalCents))}
        </td>
      </tr>`;
    })
    .join('');
}

/**
 * 1. Buyer Order Confirmation (`onOrderCreated` — strictly transactional, CAN-SPAM compliant).
 */
export function buildBuyerOrderConfirmationEmail(order) {
  const safeOrderNum = escapeHtml(order.orderNumber);
  const safeName = escapeHtml(order.customerName);
  const deliveryEstimate = computeEstimatedDeliveryRange({
    items: order.items,
    shippingTier: order.shippingTier || 'STANDARD',
    orderDate: order.paidAt || order.createdAt || new Date(),
  });
  const giftHtml = order.gift
    ? `<p style="background:#F5EFE6;padding:10px 14px;border-radius:8px;"><strong>Gift Order:</strong> Prices will be hidden on the packing slip.${
        order.gift.message ? ` Gift note: &ldquo;${escapeHtml(order.gift.message)}&rdquo;` : ''
      }</p>`
    : '';

  return {
    from: FROM_ADDRESS,
    reply_to: REPLY_TO_ADDRESS,
    to: order.customerEmail,
    subject: `Order Confirmed — ${order.orderNumber} | Triya Designs`,
    headers: {
      'Idempotency-Key': `order_confirm_${order.orderId}`,
    },
    html: `<div style="font-family:Georgia,serif;color:#2B201D;max-width:600px;">
      <h1 style="color:#B8725C;">Thank you for your order, ${safeName}!</h1>
      <p>Your order <strong>${safeOrderNum}</strong> has been confirmed.</p>
      <p style="background:#E8F3EC;color:#1B4332;padding:10px 14px;border-radius:8px;font-size:14px;"><strong>${escapeHtml(
        deliveryEstimate.label
      )}</strong><br/><span style="font-size:12px;font-weight:normal;color:#2D5A43;">Estimated (not guaranteed); excludes US holidays</span></p>
      ${giftHtml}
      <table style="width:100%;border-collapse:collapse;">${renderItemsHtml(order.items)}</table>
      <p style="margin-top:16px;">
        Subtotal: ${escapeHtml(formatCurrencyCents(order.subtotalCents))}<br/>
        Shipping: ${order.shippingCents === 0 ? 'FREE' : escapeHtml(formatCurrencyCents(order.shippingCents))}<br/>
        Tax: ${escapeHtml(formatCurrencyCents(order.taxCents))}<br/>
        <strong>Total Paid: ${escapeHtml(formatCurrencyCents(order.grandTotalCents))}</strong>
      </p>
      <p style="font-size:12px;color:#5C4A42;background:#F5EFE6;padding:8px 12px;border-radius:6px;margin-top:12px;">Tip: Add <strong>orders@triyadesigns.com</strong> to your contacts/safe senders so shipping &amp; tracking updates don&apos;t land in spam.</p>
      <p style="font-size:12px;color:#666;">Questions? Reply to this email or contact ${REPLY_TO_ADDRESS}.</p>
    </div>`,
  };
}

/**
 * 2. Trisha New-Order Alert (`onOrderCreated`).
 */
export function buildAdminNewOrderAlertEmail(order, adminBaseUrl = 'https://admin.triyadesigns.com') {
  const safeOrderNum = escapeHtml(order.orderNumber);
  const safeName = escapeHtml(order.customerName);
  const adminLink = `${adminBaseUrl.replace(/\/$/, '')}/orders/${encodeURIComponent(order.orderId)}`;
  const oversellWarning = order.needsInventoryReview
    ? `<p style="color:#B91C1C;font-weight:bold;">ACTION REQUIRED: Concurrent oversell detected — review inventory before packing.</p>`
    : '';

  return {
    from: FROM_ADDRESS,
    reply_to: REPLY_TO_ADDRESS,
    to: ADMIN_ALERT_EMAIL,
    subject: `New Order ${order.orderNumber} (${formatCurrencyCents(order.grandTotalCents)})`,
    headers: {
      'Idempotency-Key': `admin_new_order_${order.orderId}`,
    },
    html: `<div style="font-family:sans-serif;color:#2B201D;max-width:600px;">
      <h2>New Paid Order: ${safeOrderNum}</h2>
      ${oversellWarning}
      <p>Customer: <strong>${safeName}</strong></p>
      <table style="width:100%;border-collapse:collapse;">${renderItemsHtml(order.items)}</table>
      <p style="margin-top:16px;"><a href="${escapeHtml(adminLink)}">Open Order in Triya Admin</a></p>
    </div>`,
  };
}

/**
 * 3. Buyer Order Shipped (`adminUpdateFulfillment`).
 */
export function buildBuyerOrderShippedEmail(order, shipment, note = '') {
  const safeOrderNum = escapeHtml(order.orderNumber);
  const safeCarrier = escapeHtml(shipment.carrier);
  const safeTracking = escapeHtml(shipment.trackingNumber);
  const trackBtn = shipment.trackingUrl
    ? `<p><a href="${escapeHtml(shipment.trackingUrl)}" style="display:inline-block;padding:10px 20px;background:#B8725C;color:#fff;text-decoration:none;border-radius:999px;">Track Package</a></p>`
    : '';
  const noteHtml = note ? `<p>Note from Trisha: &ldquo;${escapeHtml(note)}&rdquo;</p>` : '';

  return {
    from: FROM_ADDRESS,
    reply_to: REPLY_TO_ADDRESS,
    to: order.customerEmail,
    subject: `Your Triya Designs order ${order.orderNumber} has shipped!`,
    headers: {
      'Idempotency-Key': `order_shipped_${order.orderId}_${shipment.shipmentId}`,
    },
    html: `<div style="font-family:Georgia,serif;color:#2B201D;max-width:600px;">
      <h1 style="color:#B8725C;">Your order is on its way!</h1>
      <p>Order <strong>${safeOrderNum}</strong> shipped via <strong>${safeCarrier}</strong>.</p>
      <p>Tracking #: <code>${safeTracking}</code></p>
      ${trackBtn}
      ${noteHtml}
    </div>`,
  };
}

/**
 * 4. Buyer Refund or FTC 16 CFR 435 Delay Notice.
 */
export function buildBuyerRefundOrDelayEmail(
  order,
  { kind, refundCents = 0, revisedShipDate = '', note = '', eventId = '1' }
) {
  const safeOrderNum = escapeHtml(order.orderNumber);

  if (kind === 'delay') {
    return {
      from: FROM_ADDRESS,
      reply_to: REPLY_TO_ADDRESS,
      to: order.customerEmail,
      subject: `Shipping Update for Order ${order.orderNumber} | Triya Designs`,
      headers: {
        'Idempotency-Key': `order_delay_${order.orderId}_${eventId}`,
      },
      html: `<div style="font-family:Georgia,serif;color:#2B201D;max-width:600px;">
        <h1 style="color:#B8725C;">Shipping Timeline Update</h1>
        <p>Your order <strong>${safeOrderNum}</strong> is taking slightly longer than originally estimated.</p>
        <p><strong>Revised estimated ship date:</strong> ${escapeHtml(revisedShipDate)}</p>
        ${note ? `<p>${escapeHtml(note)}</p>` : ''}
        <p>If you prefer not to wait, simply reply to this email at ${REPLY_TO_ADDRESS} and we will cancel your order for a full, cost-free refund immediately.</p>
      </div>`,
    };
  }

  return {
    from: FROM_ADDRESS,
    reply_to: REPLY_TO_ADDRESS,
    to: order.customerEmail,
    subject: `Refund Confirmation for Order ${order.orderNumber} | Triya Designs`,
    headers: {
      'Idempotency-Key': `order_refund_${order.orderId}_${eventId}`,
    },
    html: `<div style="font-family:Georgia,serif;color:#2B201D;max-width:600px;">
      <h1 style="color:#B8725C;">Refund Processed</h1>
      <p>A refund of <strong>${escapeHtml(formatCurrencyCents(refundCents))}</strong> has been issued for order <strong>${safeOrderNum}</strong>.</p>
      ${note ? `<p>${escapeHtml(note)}</p>` : ''}
      <p>Please allow 5–10 business days for your card issuer to post the credit.</p>
    </div>`,
  };
}

/**
 * 5. Support Issue Alert (`submitSupportIssue`, circuit-broken at 20/day).
 */
export function buildSupportIssueAlertEmail(ticket) {
  return {
    from: FROM_ADDRESS,
    reply_to: ticket.email || REPLY_TO_ADDRESS,
    to: SUPPORT_ALERT_EMAIL,
    subject: `Support Ticket ${ticket.ticketId} (${ticket.diagnostics?.screenContext || 'Storefront'})`,
    headers: {
      'Idempotency-Key': `support_ticket_${ticket.ticketId}`,
    },
    html: `<div style="font-family:sans-serif;color:#2B201D;max-width:600px;">
      <h2>New Support Ticket: ${escapeHtml(ticket.ticketId)}</h2>
      <p><strong>From:</strong> ${escapeHtml(ticket.email || 'Anonymous shopper')}</p>
      <p><strong>Context:</strong> ${escapeHtml(ticket.diagnostics?.screenContext || 'Unknown')} (${escapeHtml(
        ticket.diagnostics?.route || '/'
      )})</p>
      <p><strong>Message:</strong></p>
      <blockquote style="background:#FDFBF9;border-left:3px solid #B8725C;padding:10px 14px;">${escapeHtml(
        ticket.message
      )}</blockquote>
    </div>`,
  };
}
