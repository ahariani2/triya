import { describe, expect, it } from 'vitest';
import {
  addBusinessDays,
  computeEstimatedDeliveryRange,
} from '../../shared/utils/deliveryEstimate.js';
import { buildBuyerOrderConfirmationEmail } from '../../functions/ecommerce/emailTemplates.js';

describe('shared/utils/deliveryEstimate', () => {
  it('skips weekends cleanly when adding business days', () => {
    // 2026-12-25 is a Friday; +1 business day = Monday Dec 28
    const friday = new Date('2026-12-25T15:00:00Z');
    const nextBiz = addBusinessDays(friday, 1);
    expect(nextBiz.toISOString().slice(0, 10)).toBe('2026-12-28');

    // +5 business days from Friday Dec 25 = Friday Jan 1, 2027
    const fiveBiz = addBusinessDays(friday, 5);
    expect(fiveBiz.toISOString().slice(0, 10)).toBe('2027-01-01');
  });

  it('computes IN_STOCK + STANDARD (4–7 business days)', () => {
    // Monday Dec 14, 2026
    const result = computeEstimatedDeliveryRange({
      items: [{ sku: 'TR-DECL-TRASH', fulfillmentMode: 'IN_STOCK', isFinalSale: false }],
      shippingTier: 'STANDARD',
      orderDate: '2026-12-14T12:00:00Z',
    });

    expect(result.processingDays).toEqual({ min: 1, max: 2 });
    expect(result.transitDays).toEqual({ min: 3, max: 5 });
    expect(result.totalBusinessDays).toEqual({ min: 4, max: 7 });
    expect(result.formattedRange).toBe('Dec 18 – Dec 23');
    expect(result.label).toBe('Estimated Delivery: Dec 18 – Dec 23');
  });

  it('takes max processing window across mixed IN_STOCK and MADE_TO_ORDER items', () => {
    // Monday Dec 14, 2026 -> 2-4 proc + 3-5 transit = 5-9 business days -> Dec 21 - Dec 25
    const result = computeEstimatedDeliveryRange({
      items: [
        { sku: 'TR-DECL-TRASH', fulfillmentMode: 'IN_STOCK', isFinalSale: false },
        { sku: 'TR-CONF-NAME', fulfillmentMode: 'MADE_TO_ORDER', isFinalSale: true },
      ],
      shippingTier: 'STANDARD',
      orderDate: '2026-12-14T12:00:00Z',
    });

    expect(result.processingDays).toEqual({ min: 2, max: 4 });
    expect(result.totalBusinessDays).toEqual({ min: 5, max: 9 });
    expect(result.formattedRange).toBe('Dec 21 – Dec 25');
  });

  it('supports EXPEDITED shipping tier (2–3 business days transit)', () => {
    const result = computeEstimatedDeliveryRange({
      items: [{ sku: 'TR-DECL-TRASH', fulfillmentMode: 'IN_STOCK' }],
      shippingTier: 'EXPEDITED',
      orderDate: '2026-12-14T12:00:00Z',
    });

    expect(result.transitDays).toEqual({ min: 2, max: 3 });
    expect(result.totalBusinessDays).toEqual({ min: 3, max: 5 });
    expect(result.formattedRange).toBe('Dec 17 – Dec 21');
  });

  it('renders Estimated Delivery in Buyer Order Confirmation email', () => {
    const email = buildBuyerOrderConfirmationEmail({
      orderId: 'ord_est_1',
      orderNumber: '2648192045',
      customerName: 'Ananya Sharma',
      customerEmail: 'ananya@example.com',
      paidAt: '2026-12-14T12:00:00Z',
      subtotalCents: 2100,
      shippingCents: 499,
      taxCents: 173,
      grandTotalCents: 2772,
      items: [
        {
          sku: 'TR-CONF-NAME',
          title: 'Custom Name Confetti',
          variantLabel: '100 Pieces',
          quantity: 1,
          lineTotalCents: 2100,
          isFinalSale: true,
        },
      ],
    });

    expect(email.html).toContain('Estimated Delivery: Dec 21 – Dec 25');
  });
});
