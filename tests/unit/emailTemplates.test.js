import { describe, expect, it } from 'vitest';
import {
  buildAdminNewOrderAlertEmail,
  buildBuyerOrderConfirmationEmail,
  buildBuyerOrderShippedEmail,
  buildBuyerRefundOrDelayEmail,
  buildSupportIssueAlertEmail,
} from '../../functions/ecommerce/emailTemplates.js';

const XSS_PAYLOAD = `<script>alert("xss")</script>`;

const SAMPLE_ORDER = {
  orderId: 'ord_12345',
  orderNumber: 'TR-26-K7M9P2',
  customerName: `Maya ${XSS_PAYLOAD}`,
  customerEmail: 'maya@example.com',
  subtotalCents: 2100,
  shippingCents: 499,
  taxCents: 180,
  grandTotalCents: 2779,
  needsInventoryReview: true,
  gift: { message: `Happy Birthday ${XSS_PAYLOAD}` },
  items: [
    {
      sku: 'TR-CONF-NAME',
      title: 'Custom Name Confetti',
      variantLabel: '100 Pieces',
      personalizationNote: `Name: ${XSS_PAYLOAD}`,
      quantity: 1,
      lineTotalCents: 2100,
    },
  ],
};

describe('functions/ecommerce/emailTemplates (TDD §7)', () => {
  it('escapes XSS payloads and sets deterministic Idempotency-Key across all 5 templates', () => {
    const confirm = buildBuyerOrderConfirmationEmail(SAMPLE_ORDER);
    expect(confirm.headers['Idempotency-Key']).toBe('order_confirm_ord_12345');
    expect(confirm.html).not.toContain('<script>');
    expect(confirm.html).toContain('&lt;script&gt;');
    expect(confirm.html).toContain('Gift Order:');
    expect(confirm.html).toContain('orders@triyadesigns.com');
    expect(confirm.html).toContain('safe senders');

    const admin = buildAdminNewOrderAlertEmail(SAMPLE_ORDER);
    expect(admin.headers['Idempotency-Key']).toBe('admin_new_order_ord_12345');
    expect(admin.html).not.toContain('<script>');
    expect(admin.html).toContain('Concurrent oversell detected');

    const shipped = buildBuyerOrderShippedEmail(
      SAMPLE_ORDER,
      {
        shipmentId: 'shp_1',
        carrier: 'USPS',
        trackingNumber: '9400111899223847561209',
        trackingUrl: 'https://tools.usps.com/go/TrackConfirmAction?tLabels=9400111899223847561209',
      },
      `Packed with care ${XSS_PAYLOAD}`
    );
    expect(shipped.headers['Idempotency-Key']).toBe('order_shipped_ord_12345_shp_1');
    expect(shipped.html).not.toContain('<script>');
    expect(shipped.html).toContain('Track Package');

    const delay = buildBuyerRefundOrDelayEmail(SAMPLE_ORDER, {
      kind: 'delay',
      revisedShipDate: 'Dec 10, 2026',
      note: XSS_PAYLOAD,
      eventId: 'd1',
    });
    expect(delay.headers['Idempotency-Key']).toBe('order_delay_ord_12345_d1');
    expect(delay.html).not.toContain('<script>');
    expect(delay.html).toContain('cost-free refund');

    const refund = buildBuyerRefundOrDelayEmail(SAMPLE_ORDER, {
      kind: 'refund',
      refundCents: 2779,
      note: XSS_PAYLOAD,
      eventId: 'r1',
    });
    expect(refund.headers['Idempotency-Key']).toBe('order_refund_ord_12345_r1');
    expect(refund.html).not.toContain('<script>');
    expect(refund.html).toContain('$27.79');

    const support = buildSupportIssueAlertEmail({
      ticketId: 'tkt_99',
      email: 'shopper@example.com',
      message: `Help ${XSS_PAYLOAD}`,
      diagnostics: { screenContext: 'Checkout', route: '/browse' },
    });
    expect(support.headers['Idempotency-Key']).toBe('support_ticket_tkt_99');
    expect(support.html).not.toContain('<script>');
    expect(support.html).toContain('&lt;script&gt;');
  });
});
