import { describe, expect, it, vi } from 'vitest';
import {
  B2BPaymentSchedule,
  calculateB2BQuoteTotals,
  estimateB2BFeesCents,
  handleCreateB2BPaymentLink,
} from '../../functions/ecommerce/createB2BPaymentLink.js';

const VERIFIED_ADMIN = {
  uid: 'admin-trisha',
  email: 'trisha@triyadesigns.com',
  email_verified: true,
  admin: true,
};

function makeMockDb() {
  const store = new Map();
  return {
    store,
    collection: (name) => ({
      doc: (id) => ({
        set: vi.fn(async (data) => {
          store.set(`${name}/${id}`, data);
        }),
      }),
    }),
  };
}

describe('createB2BPaymentLink unit tests', () => {
  it('estimates Card (2.9% + $0.30) vs ACH (0.8%, $5.00 cap) fees accurately', () => {
    expect(estimateB2BFeesCents(0)).toEqual({
      cardFeeCents: 0,
      achFeeCents: 0,
      achSavingsCents: 0,
    });

    // $250.00 -> Card: $7.55 (755c), ACH: $2.00 (200c)
    expect(estimateB2BFeesCents(25000)).toEqual({
      cardFeeCents: 755,
      achFeeCents: 200,
      achSavingsCents: 555,
    });

    // $1,000.00 -> Card: $29.30 (2930c), ACH: capped at $5.00 (500c)
    expect(estimateB2BFeesCents(100000)).toEqual({
      cardFeeCents: 2930,
      achFeeCents: 500,
      achSavingsCents: 2430,
    });
  });

  it('calculates FULL vs DEPOSIT_50 totals without losing cents on odd totals', () => {
    const items = [
      { description: 'Custom Acrylic Keychains', quantity: 50, unitAmountCents: 451 },
    ];
    // 50 * 451 = 22550 + 1501 = 24051 (odd)
    const full = calculateB2BQuoteTotals({
      lineItems: items,
      shippingCents: 1501,
      paymentSchedule: B2BPaymentSchedule.FULL,
    });
    expect(full).toEqual({
      subtotalCents: 22550,
      shippingCents: 1501,
      fullTotalCents: 24051,
      amountDueCents: 24051,
      balanceRemainingCents: 0,
    });

    const deposit = calculateB2BQuoteTotals({
      lineItems: items,
      shippingCents: 1501,
      paymentSchedule: B2BPaymentSchedule.DEPOSIT_50,
    });
    expect(deposit.amountDueCents).toBe(12026);
    expect(deposit.balanceRemainingCents).toBe(12025);
    expect(deposit.amountDueCents + deposit.balanceRemainingCents).toBe(deposit.fullTotalCents);
  });

  it('rejects unauthenticated (401), non-admin (403), and invalid Zod payloads (400)', async () => {
    const db = makeMockDb();
    const stripe = { paymentLinks: { create: vi.fn() } };
    const validBody = {
      quoteId: 'qt_101',
      customerName: 'Priya Patel',
      customerEmail: 'priya@bloom.co',
      lineItems: [{ description: 'Custom Foil Stickers', quantity: 100, unitAmountCents: 350 }],
    };

    await expect(
      handleCreateB2BPaymentLink({ authToken: null, body: validBody, db, stripe })
    ).rejects.toMatchObject({ statusCode: 401 });

    await expect(
      handleCreateB2BPaymentLink({
        authToken: { email_verified: true, admin: false },
        body: validBody,
        db,
        stripe,
      })
    ).rejects.toMatchObject({ statusCode: 403 });

    await expect(
      handleCreateB2BPaymentLink({
        authToken: VERIFIED_ADMIN,
        body: { ...validBody, lineItems: [] },
        db,
        stripe,
      })
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      handleCreateB2BPaymentLink({
        authToken: VERIFIED_ADMIN,
        body: { ...validBody, unknownExtraField: true },
        db,
        stripe,
      })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(stripe.paymentLinks.create).not.toHaveBeenCalled();
  });

  it('creates a Stripe Payment Link with Card + ACH, 50% deposit, and B2B tax-exempt options', async () => {
    const db = makeMockDb();
    const stripe = {
      paymentLinks: {
        create: vi.fn(async () => ({
          id: 'plink_b2b_test_1',
          url: 'https://pay.triyadesigns.com/b/test_b2b_1',
        })),
      },
    };

    const res = await handleCreateB2BPaymentLink({
      authToken: VERIFIED_ADMIN,
      body: {
        quoteId: 'qt_corp_204',
        customerName: 'Maya Lin',
        customerEmail: 'maya@sunrisecafe.com',
        companyName: 'Sunrise Cafe LLC',
        lineItems: [
          { description: 'Custom Menu Boards (Wood)', quantity: 10, unitAmountCents: 8500 },
          { description: 'Logo Coaster Set (50pk)', quantity: 2, unitAmountCents: 7500 },
        ],
        shippingCents: 2500,
        paymentSchedule: B2BPaymentSchedule.DEPOSIT_50,
        allowAchBankTransfer: true,
        taxExempt: true,
        taxExemptCertificateId: 'TX-RESALE-99201',
      },
      db,
      stripe,
      nowMs: 1700000000000,
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.stripePaymentLinkId).toBe('plink_b2b_test_1');
    expect(res.body.subtotalCents).toBe(100000);
    expect(res.body.shippingCents).toBe(2500);
    expect(res.body.fullTotalCents).toBe(102500);
    expect(res.body.amountDueCents).toBe(51250);
    expect(res.body.balanceRemainingCents).toBe(51250);
    expect(res.body.paymentMethodTypes).toEqual(['card', 'us_bank_account']);
    expect(res.body.taxExempt).toBe(true);

    const stripeArg = stripe.paymentLinks.create.mock.calls[0][0];
    expect(stripeArg.payment_method_types).toEqual(['card', 'us_bank_account']);
    expect(stripeArg.automatic_tax).toEqual({ enabled: false });
    expect(stripeArg.line_items).toHaveLength(1);
    expect(stripeArg.line_items[0].price_data.unit_amount).toBe(51250);
    expect(stripeArg.metadata.taxExemptCertificateId).toBe('TX-RESALE-99201');
  });

  it('supports Card-only, 100% upfront, and taxable Stripe Automatic Tax mode', async () => {
    const db = makeMockDb();
    const stripe = {
      paymentLinks: {
        create: vi.fn(async () => ({
          id: 'plink_b2b_test_2',
          url: 'https://pay.triyadesigns.com/b/test_b2b_2',
        })),
      },
    };

    const res = await handleCreateB2BPaymentLink({
      authToken: VERIFIED_ADMIN,
      body: {
        quoteId: 'qt_event_305',
        customerName: 'Devon Brooks',
        customerEmail: 'devon@events.io',
        lineItems: [{ description: 'Table Numbers (Gold Acrylic)', quantity: 20, unitAmountCents: 1200 }],
        shippingCents: 1800,
        paymentSchedule: B2BPaymentSchedule.FULL,
        allowAchBankTransfer: false,
        taxExempt: false,
      },
      db,
      stripe,
    });

    expect(res.body.amountDueCents).toBe(25800);
    expect(res.body.balanceRemainingCents).toBe(0);
    expect(res.body.paymentMethodTypes).toEqual(['card']);

    const stripeArg = stripe.paymentLinks.create.mock.calls[0][0];
    expect(stripeArg.payment_method_types).toEqual(['card']);
    expect(stripeArg.automatic_tax).toEqual({ enabled: true });
    expect(stripeArg.line_items).toHaveLength(2); // 1 custom item + 1 shipping line
    expect(stripeArg.line_items[1].price_data.product_data.tax_code).toBe('txcd_92010001');
  });
});
