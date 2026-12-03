import { randomUUID } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { describe, expect, it, vi } from 'vitest';
import { SEED_CATALOG_PRODUCTS } from '../../shared/data/seedCatalog.js';
import {
  CheckoutIntentStatus,
  FulfillmentStatus,
  PaymentStatus,
  ShippingCarrier,
} from '../../shared/schemas/enums.js';
import { handleAdminAnonymizeCustomer } from '../../functions/ecommerce/adminAnonymizeCustomer.js';
import { handleAdminIssueRefund } from '../../functions/ecommerce/adminIssueRefund.js';
import { handleAdminUpdateFulfillment } from '../../functions/ecommerce/adminUpdateFulfillment.js';
import {
  handleCreateCheckoutSession,
  isAllowedCheckoutOrigin,
} from '../../functions/ecommerce/createCheckoutSession.js';
import { handleOnOrderCreated } from '../../functions/ecommerce/onOrderCreated.js';
import { computeEmailHmac, handleStripeWebhook } from '../../functions/ecommerce/stripeWebhook.js';
import { handleSubmitB2BQuote } from '../../functions/ecommerce/submitB2BQuote.js';
import { handleSubmitSupportIssue } from '../../functions/ecommerce/submitSupportIssue.js';
import {
  FLAT_SHIPPING_CENTS,
  FREE_SHIPPING_THRESHOLD_CENTS,
  calculateCartTotals,
} from '../../src/utils/prototypeStore.js';

const VERIFIED_ADMIN = {
  uid: 'admin-1',
  email: 'trisha@triyadesigns.com',
  email_verified: true,
  admin: true,
};

class FakeTimestamp {
  constructor(iso) {
    this._date = new Date(iso);
    this.seconds = Math.floor(this._date.getTime() / 1000);
    this.nanoseconds = 0;
  }
  toDate() {
    return new Date(this._date.getTime());
  }
}

function applyDotPathUpdates(target, updates) {
  const next = { ...target };
  for (const [key, val] of Object.entries(updates)) {
    if (val === FieldValue.delete() || val?.constructor?.name === 'DeleteTransform') {
      delete next[key];
      continue;
    }
    if (key.includes('.')) {
      const parts = key.split('.');
      let cursor = next;
      for (let i = 0; i < parts.length - 1; i += 1) {
        cursor[parts[i]] = { ...(cursor[parts[i]] || {}) };
        cursor = cursor[parts[i]];
      }
      cursor[parts[parts.length - 1]] = val;
    } else {
      next[key] = val;
    }
  }
  return next;
}

function createInMemoryDb(initial = {}) {
  const store = new Map();
  for (const [col, docs] of Object.entries(initial)) {
    const colMap = new Map();
    for (const [id, data] of Object.entries(docs)) {
      colMap.set(id, data);
    }
    store.set(col, colMap);
  }

  function ensureCol(path) {
    if (!store.has(path)) {
      store.set(path, new Map());
    }
    return store.get(path);
  }

  function makeDocRef(colPath, id) {
    return {
      id,
      path: `${colPath}/${id}`,
      async get() {
        const colMap = ensureCol(colPath);
        const exists = colMap.has(id);
        return {
          id,
          ref: makeDocRef(colPath, id),
          exists,
          data: () => (exists ? colMap.get(id) : undefined),
        };
      },
      async set(data) {
        ensureCol(colPath).set(id, data);
      },
      async update(updates) {
        const colMap = ensureCol(colPath);
        if (!colMap.has(id)) {
          throw new Error(`Missing doc ${colPath}/${id}`);
        }
        colMap.set(id, applyDotPathUpdates(colMap.get(id), updates));
      },
      async delete() {
        ensureCol(colPath).delete(id);
      },
      collection(subCol) {
        return makeCollectionRef(`${colPath}/${id}/${subCol}`);
      },
    };
  }

  function makeCollectionRef(colPath) {
    return {
      doc(id) {
        return makeDocRef(colPath, id);
      },
      async get() {
        const colMap = ensureCol(colPath);
        const docs = [...colMap.entries()].map(([id, data]) => ({
          id,
          ref: makeDocRef(colPath, id),
          exists: true,
          data: () => data,
        }));
        return { empty: docs.length === 0, size: docs.length, docs };
      },
      where(field, op, value) {
        const filters = [{ field, op, value }];
        const queryObj = {
          limit() {
            return queryObj;
          },
          where(f, o, v) {
            filters.push({ field: f, op: o, value: v });
            return queryObj;
          },
          async get() {
            const colMap = ensureCol(colPath);
            const docs = [...colMap.entries()]
              .filter(([, data]) => filters.every((flt) => data?.[flt.field] === flt.value))
              .map(([id, data]) => ({
                id,
                ref: makeDocRef(colPath, id),
                exists: true,
                data: () => data,
              }));
            return { empty: docs.length === 0, size: docs.length, docs };
          },
        };
        return queryObj;
      },
    };
  }

  let txChain = Promise.resolve();
  return {
    _store: store,
    collection: (name) => makeCollectionRef(name),
    async runTransaction(fn) {
      const run = txChain.then(async () => {
        const tx = {
          async get(refOrQuery) {
            return refOrQuery.get();
          },
          set(ref, data) {
            ensureCol(ref.path.split('/').slice(0, -1).join('/')).set(ref.id, data);
          },
          update(ref, updates) {
            const colPath = ref.path.split('/').slice(0, -1).join('/');
            const colMap = ensureCol(colPath);
            if (!colMap.has(ref.id)) {
              throw new Error(`Missing doc ${ref.path}`);
            }
            colMap.set(ref.id, applyDotPathUpdates(colMap.get(ref.id), updates));
          },
        };
        return fn(tx);
      });
      txChain = run.catch(() => {});
      return run;
    },
  };
}

describe('Audit Fixes Verification Suite', () => {
  it('adminIssueRefund prevents concurrent over-refund races via pendingRefundCents and only restocks after Stripe succeeds', async () => {
    const createdAtTs = new FakeTimestamp('2026-11-01T12:00:00.000Z');
    const decalProduct = structuredClone(
      SEED_CATALOG_PRODUCTS.find((p) => p.sku === 'TR-DECL-TRASH')
    );
    decalProduct.createdAt = createdAtTs;

    const db = createInMemoryDb({
      products: { 'TR-DECL-TRASH': decalProduct },
      orders: {
        ord_race: {
          orderId: 'ord_race',
          orderNumber: 'TR-26-RACE01',
          paymentStatus: PaymentStatus.PAID,
          fulfillmentStatus: FulfillmentStatus.NEW,
          customerEmail: 'buyer@example.com',
          grandTotalCents: 3000,
          refundedCents: 0,
          stripePaymentIntentId: 'pi_race_1',
          items: [
            {
              sku: 'TR-DECL-TRASH',
              variantId: 'matte-black',
              quantity: 2,
              isFinalSale: false,
            },
          ],
        },
      },
    });

    // Pause first Stripe refund call while second concurrent request arrives with a DIFFERENT UUID
    let releaseFirstStripe;
    const firstStripeGate = new Promise((resolve) => {
      releaseFirstStripe = resolve;
    });
    const stripe = {
      refunds: {
        create: vi.fn(async () => {
          await firstStripeGate;
          return { id: 're_1' };
        }),
      },
    };

    const p1 = handleAdminIssueRefund({
      authToken: VERIFIED_ADMIN,
      body: { orderId: 'ord_race', amountCents: 2000, idempotencyKey: randomUUID() },
      db,
      stripe,
    });

    // Wait a microtask so Transaction 1 commits pendingRefundCents = 2000
    await new Promise((r) => setTimeout(r, 10));

    await expect(
      handleAdminIssueRefund({
        authToken: VERIFIED_ADMIN,
        body: { orderId: 'ord_race', amountCents: 1500, idempotencyKey: randomUUID() },
        db,
        stripe,
      })
    ).rejects.toMatchObject({ statusCode: 409 });

    releaseFirstStripe();
    const res1 = await p1;
    expect(res1.body.refundId).toBe('re_1');

    // Now test Stripe failure rollback + no premature restock
    const orderFull = {
      orderId: 'ord_fail',
      orderNumber: 'TR-26-FAIL01',
      paymentStatus: PaymentStatus.PAID,
      fulfillmentStatus: FulfillmentStatus.NEW,
      customerEmail: 'buyer@example.com',
      grandTotalCents: 2000,
      refundedCents: 0,
      stripePaymentIntentId: 'pi_fail_1',
      items: [
        { sku: 'TR-DECL-TRASH', variantId: 'matte-black', quantity: 2, isFinalSale: false },
      ],
    };
    await db.collection('orders').doc('ord_fail').set(orderFull);

    const failingStripe = {
      refunds: {
        create: vi.fn(async () => {
          throw new Error('Stripe network outage');
        }),
      },
    };

    await expect(
      handleAdminIssueRefund({
        authToken: VERIFIED_ADMIN,
        body: {
          orderId: 'ord_fail',
          amountCents: 2000,
          idempotencyKey: randomUUID(),
          restockInventory: true,
        },
        db,
        stripe: failingStripe,
      })
    ).rejects.toThrow('Stripe network outage');

    const rolledBackOrder = (await db.collection('orders').doc('ord_fail').get()).data();
    expect(rolledBackOrder.pendingRefundCents).toBe(0);
    expect(rolledBackOrder.pendingRefundKeys).toEqual([]);

    // Inventory MUST remain 28 (no premature restock)
    const productBeforeRetry = (await db.collection('products').doc('TR-DECL-TRASH').get()).data();
    expect(productBeforeRetry.directCheckout.variants[0].fulfillment.stockCount).toBe(28);

    // Retry succeeds -> restocks 28 -> 30 AND preserves FakeTimestamp prototype on createdAt!
    const okStripe = { refunds: { create: vi.fn(async () => ({ id: 're_retry_ok' })) } };
    const retryRes = await handleAdminIssueRefund({
      authToken: VERIFIED_ADMIN,
      body: {
        orderId: 'ord_fail',
        amountCents: 2000,
        idempotencyKey: randomUUID(),
        restockInventory: true,
      },
      db,
      stripe: okStripe,
    });
    expect(retryRes.body.restockedSkus).toEqual(['TR-DECL-TRASH/matte-black']);

    const productAfterRetry = (await db.collection('products').doc('TR-DECL-TRASH').get()).data();
    expect(productAfterRetry.directCheckout.variants[0].fulfillment.stockCount).toBe(30);
    expect(productAfterRetry.createdAt).toBeInstanceOf(FakeTimestamp);
  });

  it('stripeWebhook preserves Timestamp createdAt, appends out-of-order events, updates CRM/pending refunds on charge.refunded, and omits undefined dispute.reason', async () => {
    const createdAtTs = new FakeTimestamp('2026-11-01T12:00:00.000Z');
    const ringProduct = structuredClone(
      SEED_CATALOG_PRODUCTS.find((p) => p.sku === 'TR-CONF-RING')
    );
    ringProduct.createdAt = createdAtTs;

    const pepper = 'test-pepper';
    const emailHmac = computeEmailHmac('buyer@example.com', pepper);
    const refundKey = randomUUID();

    const db = createInMemoryDb({
      products: { 'TR-CONF-RING': ringProduct },
      checkout_intents: {
        int_ooo: {
          intentId: 'int_ooo',
          status: CheckoutIntentStatus.OPEN,
          subtotalCents: 1350,
          shippingCents: 499,
          policyVersion: '2026-11-v1',
          items: [
            {
              sku: 'TR-CONF-RING',
              title: ringProduct.title,
              imageUrl: ringProduct.media[0].url,
              variantId: 'gold',
              variantLabel: 'Gold Glitter',
              quantity: 1,
              unitPriceCents: 1350,
              lineTotalCents: 1350,
              isFinalSale: true,
            },
          ],
        },
      },
      orders: {
        ord_ooo: {
          orderId: 'ord_ooo',
          orderNumber: 'TR-26-K7M9P2',
          paymentStatus: PaymentStatus.REFUNDED,
          fulfillmentStatus: FulfillmentStatus.CANCELLED,
          refundedCents: 500,
          pendingRefundCents: 1500,
          pendingRefundKeys: [refundKey],
          stripeSessionId: 'cs_ooo',
          fulfillmentEvents: [
            { type: 'REFUNDED', label: 'Pre-existing refund', actor: 'stripe_webhook', at: 1000 },
          ],
        },
      },
      customers: {
        [emailHmac]: {
          emailHmac,
          email: 'buyer@example.com',
          emailNormalized: 'buyer@example.com',
          name: 'Buyer',
          orderCount: 1,
          lifetimeSpendCents: 2000,
          countedOrderIds: ['ord_ooo'],
          countedRefundIds: [],
          createdAt: createdAtTs,
          updatedAt: createdAtTs,
        },
      },
    });

    const completedEvent = {
      id: 'evt_ooo_completed',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_ooo',
          payment_status: 'paid',
          currency: 'usd',
          amount_subtotal: 1350,
          amount_total: 2000,
          payment_intent: 'pi_ooo',
          metadata: { intentId: 'int_ooo' },
          customer_details: { email: 'buyer@example.com', name: 'Buyer' },
          shipping_details: {
            name: 'Buyer',
            address: { line1: '1 Main St', city: 'Austin', state: 'TX', postalCode: '78701', postal_code: '78701' },
          },
          total_details: { amount_shipping: 499, amount_tax: 151, amount_discount: 0 },
        },
      },
    };

    const makeStripe = (evt) => ({ webhooks: { constructEvent: () => evt } });

    await handleStripeWebhook({
      rawBody: JSON.stringify(completedEvent),
      signature: 'sig',
      webhookSecret: 'sec',
      hmacPepper: pepper,
      db,
      stripe: makeStripe(completedEvent),
      nowMs: 2000,
    });

    const prodAfter = (await db.collection('products').doc('TR-CONF-RING').get()).data();
    expect(prodAfter.createdAt).toBeInstanceOf(FakeTimestamp);
    expect(prodAfter.directCheckout.variants[0].fulfillment.stockCount).toBe(2);

    const oooOrder = (await db.collection('orders').doc('ord_ooo').get()).data();
    expect(oooOrder.paymentStatus).toBe(PaymentStatus.REFUNDED);
    expect(oooOrder.fulfillmentEvents.map((e) => e.type)).toEqual(['REFUNDED', 'PAID']);

    // Now test charge.refunded: CRM lifetimeSpendCents decremented & clamped, pendingRefund cleared, email sent
    const sendRefundEmail = vi.fn(async () => ({}));
    const refundEvent = {
      id: 'evt_refund_1',
      type: 'charge.refunded',
      data: {
        object: {
          payment_intent: 'pi_ooo',
          amount_refunded: 2000,
          refunds: { data: [{ id: 're_1', metadata: { idempotencyKey: refundKey } }] },
        },
      },
    };

    await handleStripeWebhook({
      rawBody: JSON.stringify(refundEvent),
      signature: 'sig',
      webhookSecret: 'sec',
      hmacPepper: pepper,
      db,
      stripe: makeStripe(refundEvent),
      sendRefundEmail,
      nowMs: 3000,
    });

    const orderAfterRefund = (await db.collection('orders').doc('ord_ooo').get()).data();
    expect(orderAfterRefund.pendingRefundCents).toBe(0);
    expect(orderAfterRefund.pendingRefundKeys).toEqual([]);

    const crmAfterRefund = (await db.collection('customers').doc(emailHmac).get()).data();
    expect(crmAfterRefund.lifetimeSpendCents).toBe(500); // 2000 - (2000 - 500) = 500
    expect(crmAfterRefund.countedRefundIds).toEqual(['evt_refund_1']);
    expect(sendRefundEmail).toHaveBeenCalledTimes(1);
    expect(sendRefundEmail.mock.calls[0][0].headers['Idempotency-Key']).toBe(
      'order_refund_ord_ooo_evt_refund_1'
    );

    // Dispute with missing reason does NOT emit note: undefined
    const disputeEvent = {
      id: 'evt_dispute_noreason',
      type: 'charge.dispute.created',
      data: { object: { payment_intent: 'pi_ooo' } },
    };
    await handleStripeWebhook({
      rawBody: JSON.stringify(disputeEvent),
      signature: 'sig',
      webhookSecret: 'sec',
      hmacPepper: pepper,
      db,
      stripe: makeStripe(disputeEvent),
      nowMs: 4000,
    });
    const orderAfterDispute = (await db.collection('orders').doc('ord_ooo').get()).data();
    const lastEvt = orderAfterDispute.fulfillmentEvents.at(-1);
    expect(lastEvt.type).toBe('DISPUTED');
    expect('note' in lastEvt).toBe(false);
  });

  it('onOrderCreated and submitB2BQuote support both string and { token } FCM shapes', async () => {
    const db = createInMemoryDb({
      metadata: {
        admin_devices: {
          tokens: ['tok-str', { token: 'tok-obj', platform: 'ios' }, { token: '' }, null],
        },
      },
    });
    const sendFcm = vi.fn(async () => ({}));

    const orderRes = await handleOnOrderCreated({
      order: {
        orderId: 'ord_fcm',
        orderNumber: 'TR-26-FCM001',
        customerEmail: 'a@example.com',
        customerEmailNormalized: 'a@example.com',
        customerEmailHmac: computeEmailHmac('a@example.com', 'pep'),
        customerName: 'A',
        grandTotalCents: 1500,
        subtotalCents: 1500,
        shippingCents: 0,
        taxCents: 0,
        items: [],
      },
      db,
      sendFcm,
    });
    expect(orderRes.fcmSentCount).toBe(2);
    expect(sendFcm.mock.calls[0][0].tokens).toEqual(['tok-str', 'tok-obj']);

    const b2bRes = await handleSubmitB2BQuote({
      body: {
        companyName: 'Acme',
        contactName: 'Jo',
        email: 'jo@acme.example',
        productType: 'Confetti',
        quantity: '200',
      },
      db,
      sendFcm,
    });
    expect(b2bRes.body.fcmSentCount).toBe(2);
    expect(sendFcm.mock.calls[1][0].tokens).toEqual(['tok-str', 'tok-obj']);
  });

  it('createCheckoutSession persists OPEN intent BEFORE Stripe session and enforces strict origin allowlist', async () => {
    expect(isAllowedCheckoutOrigin('https://triyadesigns.com')).toBe(true);
    expect(isAllowedCheckoutOrigin('https://triya-designs.web.app')).toBe(true);
    expect(isAllowedCheckoutOrigin('https://triya-designs--m5-demo.web.app')).toBe(true);
    expect(isAllowedCheckoutOrigin('http://localhost:5173')).toBe(true);
    expect(isAllowedCheckoutOrigin('http://127.0.0.1:4173')).toBe(true);
    expect(isAllowedCheckoutOrigin('https://evil.com')).toBe(false);
    expect(isAllowedCheckoutOrigin('https://triyadesigns.com.evil.com')).toBe(false);
    expect(isAllowedCheckoutOrigin('http://triyadesigns.com')).toBe(false);

    const db = createInMemoryDb({
      products: { 'TR-CONF-RING': structuredClone(SEED_CATALOG_PRODUCTS.find((p) => p.sku === 'TR-CONF-RING')) },
    });

    const callOrder = [];
    const origSet = db.collection('checkout_intents').doc('x').set;
    void origSet;
    const trackedDb = {
      collection(name) {
        const col = db.collection(name);
        if (name !== 'checkout_intents') return col;
        return {
          doc(id) {
            const d = col.doc(id);
            return {
              ...d,
              async set(data) {
                callOrder.push(`set_intent:${data.status}`);
                return d.set(data);
              },
              async update(data) {
                callOrder.push(`update_intent:${data.stripeSessionId}`);
                return d.update(data);
              },
            };
          },
        };
      },
    };

    const stripe = {
      checkout: {
        sessions: {
          create: vi.fn(async () => {
            callOrder.push('stripe_create');
            return { id: 'cs_ordered', url: 'https://checkout.stripe.com/c/pay/cs_ordered' };
          }),
        },
      },
    };

    await expect(
      handleCreateCheckoutSession({
        body: { items: [{ sku: 'TR-CONF-RING', variantId: 'gold', quantity: 1 }] },
        db: trackedDb,
        stripe,
        origin: 'https://evil.example.com',
      })
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();

    const ok = await handleCreateCheckoutSession({
      body: { items: [{ sku: 'TR-CONF-RING', variantId: 'gold', quantity: 1 }] },
      db: trackedDb,
      stripe,
      origin: 'https://triya-designs--preview-123.web.app',
    });
    expect(ok.stripeSessionId).toBe('cs_ordered');
    expect(callOrder).toEqual(['set_intent:OPEN', 'stripe_create', 'update_intent:cs_ordered']);
  });

  it('adminUpdateFulfillment supports split shipments, guards SEND_DELAY_NOTICE to NEW/PACKED, and uses deterministic idempotency key', async () => {
    const db = createInMemoryDb({
      orders: {
        ord_ship: {
          orderId: 'ord_ship',
          orderNumber: 'TR-26-SHP001',
          paymentStatus: PaymentStatus.PAID,
          fulfillmentStatus: FulfillmentStatus.NEW,
          customerEmail: 'buyer@example.com',
          shipments: [],
          fulfillmentEvents: [],
        },
      },
    });
    const sendEmail = vi.fn(async () => ({}));

    // Deterministic delay notice key across different timestamps
    await handleAdminUpdateFulfillment({
      authToken: VERIFIED_ADMIN,
      body: { action: 'SEND_DELAY_NOTICE', orderId: 'ord_ship', revisedShipDate: 'Dec 10, 2026' },
      db,
      sendEmail,
      nowMs: 1000,
    });
    await handleAdminUpdateFulfillment({
      authToken: VERIFIED_ADMIN,
      body: { action: 'SEND_DELAY_NOTICE', orderId: 'ord_ship', revisedShipDate: 'Dec 10, 2026' },
      db,
      sendEmail,
      nowMs: 999999,
    });
    expect(sendEmail.mock.calls[0][0].headers['Idempotency-Key']).toBe(
      sendEmail.mock.calls[1][0].headers['Idempotency-Key']
    );

    // Ship box 1, then split-ship box 2 (SHIPPED -> SHIPPED)
    await handleAdminUpdateFulfillment({
      authToken: VERIFIED_ADMIN,
      body: {
        action: 'ADD_SHIPMENT',
        orderId: 'ord_ship',
        carrier: ShippingCarrier.USPS,
        trackingNumber: '9400111899223847561209',
      },
      db,
      sendEmail,
    });
    await handleAdminUpdateFulfillment({
      authToken: VERIFIED_ADMIN,
      body: {
        action: 'ADD_SHIPMENT',
        orderId: 'ord_ship',
        carrier: ShippingCarrier.UPS,
        trackingNumber: '1Z999AA10123456784',
      },
      db,
      sendEmail,
    });

    const shippedOrder = (await db.collection('orders').doc('ord_ship').get()).data();
    expect(shippedOrder.shipments).toHaveLength(2);

    // Delay notice rejected once SHIPPED (409)
    await expect(
      handleAdminUpdateFulfillment({
        authToken: VERIFIED_ADMIN,
        body: { action: 'SEND_DELAY_NOTICE', orderId: 'ord_ship', revisedShipDate: 'Dec 15, 2026' },
        db,
        sendEmail,
      })
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it('DSAR scrubs gift.message, deletes customers files, avoids null phones, and matches normalized support emails', async () => {
    const pepper = 'dsar-pepper';
    const emailHmac = computeEmailHmac('ananya@example.com', pepper);
    const db = createInMemoryDb({
      orders: {
        ord_dsar: {
          orderId: 'ord_dsar',
          orderNumber: 'TR-26-DSAR01',
          customerEmail: 'Ananya@Example.com',
          customerEmailNormalized: 'ananya@example.com',
          customerEmailHmac: emailHmac,
          customerName: 'Ananya',
          customerPhone: '512-555-0199',
          gift: { message: 'Happy Birthday Priya!' },
          shippingAddress: { city: 'Austin', state: 'TX' },
          items: [{ sku: 'TR-CONF-NAME', personalizationNote: 'Priya' }],
        },
      },
      customers: {
        [emailHmac]: {
          emailHmac,
          email: 'ananya@example.com',
          emailNormalized: 'ananya@example.com',
          name: 'Ananya',
          phone: '512-555-0199',
        },
      },
    });
    await db.collection('customers').doc(emailHmac).collection('notes').doc('n1').set({ text: 'note' });
    await db.collection('customers').doc(emailHmac).collection('files').doc('f1').set({ url: 'x' });

    const tktRes = await handleSubmitSupportIssue({
      body: { email: 'Ananya@Example.com', message: 'Need help' },
      db,
    });
    const createdTicket = (await db.collection('support_tickets').doc(tktRes.body.ticketId).get()).data();
    expect(createdTicket.email).toBe('ananya@example.com');
    expect(createdTicket.emailNormalized).toBe('ananya@example.com');

    const res = await handleAdminAnonymizeCustomer({
      authToken: VERIFIED_ADMIN,
      body: { email: 'ANANYA@EXAMPLE.COM' },
      hmacPepper: pepper,
      db,
    });
    expect(res.body).toEqual({
      ok: true,
      ordersAnonymized: 1,
      customerScrubbed: true,
      notesDeleted: 1,
      filesDeleted: 1,
      supportTicketsScrubbed: 1,
    });

    const scrubbedOrder = (await db.collection('orders').doc('ord_dsar').get()).data();
    expect(scrubbedOrder.gift.message).toBe('[REDACTED]');
    expect('customerPhone' in scrubbedOrder).toBe(false);

    const scrubbedCustomer = (await db.collection('customers').doc(emailHmac).get()).data();
    expect('phone' in scrubbedCustomer).toBe(false);
    expect((await db.collection('customers').doc(emailHmac).collection('files').get()).size).toBe(0);
  });

  it('prototypeStore shipping defaults match TDD v2.1 ($4.99 flat / free at >= $35.00)', () => {
    expect(FLAT_SHIPPING_CENTS).toBe(499);
    expect(FREE_SHIPPING_THRESHOLD_CENTS).toBe(3500);

    const underThreshold = calculateCartTotals([
      { sku: 'TR-CONF-RING', variantId: 'gold', quantity: 2 }, // $27.00
    ]);
    expect(underThreshold.subtotalCents).toBe(2700);
    expect(underThreshold.shippingCents).toBe(499);

    const atOrOverThreshold = calculateCartTotals([
      { sku: 'TR-CONF-RING', variantId: 'gold', quantity: 3 }, // $40.50
    ]);
    expect(atOrOverThreshold.subtotalCents).toBe(4050);
    expect(atOrOverThreshold.shippingCents).toBe(0);
  });
});
