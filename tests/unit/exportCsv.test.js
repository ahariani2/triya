import { describe, expect, it } from 'vitest';
import { buildAccountingCsv } from '../../shared/utils/exportCsv.js';

describe('shared/utils/exportCsv', () => {
  it('neutralizes formula injection, omits street addresses, masks gift state, and computes Stripe fee net', () => {
    const csv = buildAccountingCsv([
      {
        orderNumber: 'TR-26-K7M9P2',
        paidAt: new Date('2026-11-30T12:00:00.000Z'),
        paymentStatus: 'PAID',
        fulfillmentStatus: 'SHIPPED',
        customerName: '=CMD|\' /C calc\'!A0',
        shippingAddress: {
          line1: '742 Cedar Grove Ln',
          state: 'TX',
        },
        subtotalCents: 4200,
        shippingCents: 0,
        taxCents: 300,
        discountCents: 0,
        grandTotalCents: 4500,
        refundedCents: 0,
      },
      {
        orderNumber: 'TR-26-GIFT01',
        paidAt: '2026-11-30T13:00:00.000Z',
        paymentStatus: 'PAID',
        fulfillmentStatus: 'NEW',
        customerName: 'Gift Buyer',
        gift: { message: 'Enjoy!' },
        shippingAddress: {
          line1: '999 Secret Ave',
          state: 'OR',
        },
        subtotalCents: 2000,
        shippingCents: 499,
        taxCents: 0,
        discountCents: 0,
        grandTotalCents: 2499,
        refundedCents: 0,
      },
    ]);

    expect(csv).toContain("'=CMD|' /C calc'!A0");
    expect(csv).not.toContain('742 Cedar Grove Ln');
    expect(csv).not.toContain('999 Secret Ave');
    expect(csv).toContain(',GIFT,');
    expect(csv).toContain(',TX,');
    // Stripe fee on $45.00 = round(4500*0.029)+30 = 161 cents ($1.61), net = $43.39
    expect(csv).toContain('1.61,43.39');
  });
});
