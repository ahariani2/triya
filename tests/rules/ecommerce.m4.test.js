import { randomUUID } from 'node:crypto';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SEED_CATALOG_PRODUCTS } from '../../shared/data/seedCatalog.js';
import {
  FulfillmentStatus,
  PaymentStatus,
  ShippingCarrier,
} from '../../shared/schemas/enums.js';
import { computeEmailHmac } from '../../functions/ecommerce/stripeWebhook.js';
import { handleOnOrderCreated } from '../../functions/ecommerce/onOrderCreated.js';
import { handleAdminUpdateFulfillment } from '../../functions/ecommerce/adminUpdateFulfillment.js';
import { handleAdminIssueRefund } from '../../functions/ecommerce/adminIssueRefund.js';
import { handleAdminAnonymizeCustomer } from '../../functions/ecommerce/adminAnonymizeCustomer.js';
import { handleCheckOverdueOrders } from '../../functions/ecommerce/checkOverdueOrders.js';

const PROJECT_ID = 'demo-triya-designs';
const HMAC_PEPPER = 'm4-emulator-pepper';
const VERIFIED_ADMIN = {
  uid: 'admin-trisha',
  email: 'trisha@triyadesigns.com',
  email_verified: true,
  admin: true,
};

let db;

async function clearCollections() {
  for (const name of ['products', 'orders', 'customers', 'support_tickets', 'metadata']) {
    const snap = await db.collection(name).get();
    for (const docSnap of snap.docs) {
      if (name === 'customers') {
        const notes = await docSnap.ref.collection('notes').get();
        await Promise.all(notes.docs.map((n) => n.ref.delete()));
      }
      await docSnap.ref.delete();
    }
  }
}

function makeOrder(overrides = {}) {
  const email = 'ananya@example.com';
  return {
    orderId: 'ord_m4_1',
    orderNumber: 'TR-26-M4TEST',
    paymentStatus: PaymentStatus.PAID,
    fulfillmentStatus: FulfillmentStatus.NEW,
    customerEmail: email,
    customerEmailNormalized: email,
    customerEmailHmac: computeEmailHmac(email, HMAC_PEPPER),
    customerName: 'Ananya Sharma',
    customerPhone: '512-555-0199',
    shippingAddress: {
      recipientName: 'Ananya Sharma',
      line1: '742 Cedar Grove Ln',
      city: 'Austin',
      state: 'TX',
      postalCode: '78704',
      country: 'US',
    },
    currency: 'USD',
    subtotalCents: 2398,
    shippingCents: 499,
    taxCents: 200,
    discountCents: 0,
    grandTotalCents: 3097,
    refundedCents: 0,
    items: [
      {
        sku: 'TR-DECL-TRASH',
        title: 'Minimalist Trash & Recycling Icon Decals',
        imageUrl: 'https://i.etsystatic.com/example.jpg',
        variantId: 'matte-black',
        variantLabel: 'Matte Black',
        quantity: 2,
        unitPriceCents: 1199,
        lineTotalCents: 2398,
        isFinalSale: false,
      },
    ],
    shipments: [],
    fulfillmentEvents: [{ type: 'PAID', label: 'Paid', actor: 'stripe_webhook', at: Date.now() }],
    needsInventoryReview: false,
    stripeSessionId: 'cs_m4_1',
    stripePaymentIntentId: 'pi_m4_1',
    promisedShipByDate: new Date(Date.now() + 12 * 60 * 60 * 1000),
    createdAt: new Date(),
    paidAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('Milestone 4 Admin Fulfillment, Refund, DSAR & Overdue Cron (Firestore Emulator)', () => {
  beforeAll(() => {
    if (getApps().length === 0) {
      initializeApp({ projectId: PROJECT_ID });
    }
    db = getFirestore();
  });

  beforeEach(async () => {
    await clearCollections();
    for (const p of SEED_CATALOG_PRODUCTS) {
      await db.collection('products').doc(p.sku).set(p);
    }
  });

  it('onOrderCreated idempotently upserts CRM (never double-counting), sends 2 emails, and sends FCM push', async () => {
    await db.collection('metadata').doc('admin_devices').set({ tokens: ['fcm-1', 'fcm-2'] });
    const order = makeOrder();
    const sendEmail = vi.fn(async () => ({}));
    const sendFcm = vi.fn(async () => ({}));

    const r1 = await handleOnOrderCreated({ order, db, sendEmail, sendFcm });
    expect(r1).toEqual({ crmUpdated: true, emailsSent: 2, fcmSentCount: 2 });

    // Retry same order -> CRM NOT double-counted!
    const r2 = await handleOnOrderCreated({ order, db, sendEmail, sendFcm });
    expect(r2.crmUpdated).toBe(false);

    const crm = (await db.collection('customers').doc(order.customerEmailHmac).get()).data();
    expect(crm.orderCount).toBe(1);
    expect(crm.lifetimeSpendCents).toBe(3097);
    expect(crm.shippingAddress).toBeUndefined();
  });

  it('adminUpdateFulfillment enforces admin auth, blocks DISPUTED with 409, ships with server trackingUrl, and sends FTC delay notice', async () => {
    const order = makeOrder();
    await db.collection('orders').doc(order.orderId).set(order);
    const sendEmail = vi.fn(async () => ({}));

    // Unverified/non-admin rejected with 403
    await expect(
      handleAdminUpdateFulfillment({
        authToken: { email_verified: false, admin: true },
        body: { action: 'MARK_PACKED', orderId: order.orderId },
        db,
      })
    ).rejects.toMatchObject({ statusCode: 403 });

    // FTC Delay Notice
    await handleAdminUpdateFulfillment({
      authToken: VERIFIED_ADMIN,
      body: {
        action: 'SEND_DELAY_NOTICE',
        orderId: order.orderId,
        revisedShipDate: 'Dec 5, 2026',
      },
      db,
      sendEmail,
    });
    expect(sendEmail).toHaveBeenCalledTimes(1);

    // Pack -> Ship -> Deliver
    await handleAdminUpdateFulfillment({
      authToken: VERIFIED_ADMIN,
      body: { action: 'MARK_PACKED', orderId: order.orderId },
      db,
    });
    const shipRes = await handleAdminUpdateFulfillment({
      authToken: VERIFIED_ADMIN,
      body: {
        action: 'ADD_SHIPMENT',
        orderId: order.orderId,
        carrier: ShippingCarrier.USPS,
        trackingNumber: '9400111899223847561209',
      },
      db,
      sendEmail,
    });
    expect(shipRes.body.shipment.trackingUrl).toContain('tools.usps.com');
    expect(sendEmail).toHaveBeenCalledTimes(2);

    await handleAdminUpdateFulfillment({
      authToken: VERIFIED_ADMIN,
      body: { action: 'MARK_DELIVERED', orderId: order.orderId },
      db,
    });
    expect((await db.collection('orders').doc(order.orderId).get()).data().fulfillmentStatus).toBe(
      FulfillmentStatus.DELIVERED
    );

    // Disputed order locked against packing with HTTP 409
    const disputed = makeOrder({
      orderId: 'ord_disputed',
      paymentStatus: PaymentStatus.DISPUTED,
    });
    await db.collection('orders').doc(disputed.orderId).set(disputed);
    await expect(
      handleAdminUpdateFulfillment({
        authToken: VERIFIED_ADMIN,
        body: { action: 'MARK_PACKED', orderId: disputed.orderId },
        db,
      })
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it('adminIssueRefund enforces balance check, UUID idempotency lock, and optional pre-ship restock', async () => {
    const order = makeOrder();
    await db.collection('orders').doc(order.orderId).set(order);
    const stripe = {
      refunds: {
        create: vi.fn(async () => ({ id: 're_test_1' })),
      },
    };

    // Over-refund rejected with 409
    await expect(
      handleAdminIssueRefund({
        authToken: VERIFIED_ADMIN,
        body: {
          orderId: order.orderId,
          amountCents: 99999,
          idempotencyKey: randomUUID(),
        },
        db,
        stripe,
      })
    ).rejects.toMatchObject({ statusCode: 409 });

    // Full pre-ship refund restocks TR-DECL-TRASH/matte-black (28 -> 30)
    const key = randomUUID();
    const res1 = await handleAdminIssueRefund({
      authToken: VERIFIED_ADMIN,
      body: {
        orderId: order.orderId,
        amountCents: 3097,
        idempotencyKey: key,
        restockInventory: true,
      },
      db,
      stripe,
    });
    expect(res1.body.duplicate).toBe(false);
    expect(res1.body.restockedSkus).toContain('TR-DECL-TRASH/matte-black');

    const decals = (await db.collection('products').doc('TR-DECL-TRASH').get()).data();
    expect(decals.directCheckout.variants[0].fulfillment.stockCount).toBe(30);

    // Duplicate click with same UUID -> no-op, Stripe NOT called twice
    const res2 = await handleAdminIssueRefund({
      authToken: VERIFIED_ADMIN,
      body: {
        orderId: order.orderId,
        amountCents: 3097,
        idempotencyKey: key,
      },
      db,
      stripe,
    });
    expect(res2.body.duplicate).toBe(true);
    expect(stripe.refunds.create).toHaveBeenCalledTimes(1);
  });

  it('adminAnonymizeCustomer scrubs PII across orders, CRM (+notes), and support_tickets while retaining financial totals', async () => {
    const order = makeOrder();
    await db.collection('orders').doc(order.orderId).set(order);
    await handleOnOrderCreated({ order, db });
    await db.collection('customers').doc(order.customerEmailHmac).collection('notes').doc('n1').set({
      text: 'Private merchant note',
    });
    await db.collection('support_tickets').doc('tkt_dsar').set({
      ticketId: 'tkt_dsar',
      email: order.customerEmail,
      message: 'Where is my package?',
      status: 'OPEN',
    });

    const res = await handleAdminAnonymizeCustomer({
      authToken: VERIFIED_ADMIN,
      body: { email: order.customerEmail },
      hmacPepper: HMAC_PEPPER,
      db,
    });
    expect(res.body).toEqual({
      ok: true,
      ordersAnonymized: 1,
      customerScrubbed: true,
      notesDeleted: 1,
      filesDeleted: 0,
      supportTicketsScrubbed: 1,
    });

    const scrubbedOrder = (await db.collection('orders').doc(order.orderId).get()).data();
    expect(scrubbedOrder.customerName).toBe('Redacted Customer');
    expect(scrubbedOrder.shippingAddress.line1).toBe('Redacted');
    expect(scrubbedOrder.grandTotalCents).toBe(3097); // statutory financial total retained

    const scrubbedCrm = (await db.collection('customers').doc(order.customerEmailHmac).get()).data();
    expect(scrubbedCrm.anonymized).toBe(true);
    expect(scrubbedCrm.name).toBe('Redacted Customer');
  });

  it('checkOverdueOrders flags NEW/PACKED orders due within 24h and alerts Trisha', async () => {
    const nowMs = Date.UTC(2026, 10, 30, 12, 0, 0);
    await db.collection('orders').doc('ord_due_soon').set(
      makeOrder({
        orderId: 'ord_due_soon',
        orderNumber: 'TR-26-DUE001',
        fulfillmentStatus: FulfillmentStatus.NEW,
        promisedShipByDate: new Date(nowMs + 6 * 60 * 60 * 1000),
      })
    );
    await db.collection('orders').doc('ord_not_due').set(
      makeOrder({
        orderId: 'ord_not_due',
        orderNumber: 'TR-26-LATER1',
        fulfillmentStatus: FulfillmentStatus.NEW,
        promisedShipByDate: new Date(nowMs + 72 * 60 * 60 * 1000),
      })
    );

    const sendEmail = vi.fn(async () => ({}));
    const res = await handleCheckOverdueOrders({ db, sendEmail, nowMs });
    expect(res.overdueCount).toBe(1);
    expect(res.overdueOrderIds).toEqual(['ord_due_soon']);
    expect(res.alertSent).toBe(true);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });
});
