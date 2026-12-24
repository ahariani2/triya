import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  B2BPaymentSchedule,
  handleCreateB2BPaymentLink,
} from '../../functions/ecommerce/createB2BPaymentLink.js';

const PROJECT_ID = 'demo-triya-designs';
const VERIFIED_ADMIN = {
  uid: 'admin-trisha',
  email: 'trisha@triyadesigns.com',
  email_verified: true,
  admin: true,
};

let db;

async function clearCollection(name) {
  const snap = await db.collection(name).get();
  await Promise.all(snap.docs.map((d) => d.ref.delete()));
}

describe('createB2BPaymentLink (Firestore Emulator)', () => {
  beforeAll(() => {
    if (getApps().length === 0) {
      initializeApp({ projectId: PROJECT_ID });
    }
    db = getFirestore();
  });

  beforeEach(async () => {
    await clearCollection('b2b_payment_links');
    await clearCollection('quotes');
  });

  it('persists b2b_payment_links record in Firestore without mutating live quotes/ collection', async () => {
    // Seed a live B2B quote doc to confirm it remains untouched
    await db.collection('quotes').doc('qt_live_001').set({
      name: 'Riya Kapoor',
      email: 'riya@kapoorevents.com',
      status: 'new',
    });

    const stripe = {
      paymentLinks: {
        create: vi.fn(async () => ({
          id: 'plink_emu_001',
          url: 'https://pay.triyadesigns.com/b/emu_001',
        })),
      },
    };

    const res = await handleCreateB2BPaymentLink({
      authToken: VERIFIED_ADMIN,
      body: {
        quoteId: 'qt_live_001',
        customerName: 'Riya Kapoor',
        customerEmail: 'riya@kapoorevents.com',
        companyName: 'Kapoor Events Co.',
        lineItems: [
          { description: 'Custom Gold Mirror Welcome Sign', quantity: 1, unitAmountCents: 18500 },
          { description: 'Laser-Cut Place Cards', quantity: 120, unitAmountCents: 325 },
        ],
        shippingCents: 3500,
        paymentSchedule: B2BPaymentSchedule.DEPOSIT_50,
        allowAchBankTransfer: true,
        taxExempt: true,
        taxExemptCertificateId: 'TX-EXEMPT-5512',
        notes: '50% deposit before laser production begins',
      },
      db,
      stripe,
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.amountDueCents).toBe(30500); // (18500 + 39000 + 3500) / 2 = 61000 / 2
    expect(res.body.balanceRemainingCents).toBe(30500);

    const persisted = (await db.collection('b2b_payment_links').doc(res.body.id).get()).data();
    expect(persisted).toBeDefined();
    expect(persisted.quoteId).toBe('qt_live_001');
    expect(persisted.stripePaymentLinkId).toBe('plink_emu_001');
    expect(persisted.paymentMethodTypes).toEqual(['card', 'us_bank_account']);
    expect(persisted.taxExempt).toBe(true);
    expect(persisted.createdBy).toBe('trisha@triyadesigns.com');
    expect(persisted.status).toBe('ACTIVE');

    // Confirm live quotes/ doc was NOT mutated
    const liveQuote = (await db.collection('quotes').doc('qt_live_001').get()).data();
    expect(liveQuote).toEqual({
      name: 'Riya Kapoor',
      email: 'riya@kapoorevents.com',
      status: 'new',
    });
  });

  it('rejects unverified admin token before calling Stripe or writing to Firestore', async () => {
    const stripe = { paymentLinks: { create: vi.fn() } };

    await expect(
      handleCreateB2BPaymentLink({
        authToken: { uid: 'u1', email: 'trisha@triyadesigns.com', email_verified: false, admin: true },
        body: {
          quoteId: 'qt_live_002',
          customerName: 'Alex',
          customerEmail: 'alex@acme.com',
          lineItems: [{ description: 'Bulk Keychains', quantity: 50, unitAmountCents: 500 }],
        },
        db,
        stripe,
      })
    ).rejects.toMatchObject({ statusCode: 403 });

    const snap = await db.collection('b2b_payment_links').get();
    expect(snap.size).toBe(0);
    expect(stripe.paymentLinks.create).not.toHaveBeenCalled();
  });
});
