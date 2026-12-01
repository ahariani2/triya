import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SEED_CATALOG_PRODUCTS } from '../../shared/data/seedCatalog.js';
import {
  CheckoutIntentStatus,
  FulfillmentStatus,
  PaymentStatus,
} from '../../shared/schemas/enums.js';
import { handleCreateCheckoutSession, SHIPPING_TAX_CODE } from '../../functions/ecommerce/createCheckoutSession.js';
import { handleStripeWebhook } from '../../functions/ecommerce/stripeWebhook.js';
import { handleGetOrderSummary } from '../../functions/ecommerce/getOrderSummary.js';
import { renderProductOgHtml } from '../../functions/ecommerce/ogMetaRenderer.js';

const PROJECT_ID = 'demo-triya-designs';
const HMAC_PEPPER = 'test-emulator-pepper-secret';
const WEBHOOK_SECRET = 'whsec_test_emulator';

let db;

async function clearCollections() {
  const cols = [
    'products',
    'checkout_intents',
    'orders',
    'processed_stripe_events',
  ];
  for (const name of cols) {
    const snap = await db.collection(name).get();
    await Promise.all(snap.docs.map((d) => d.ref.delete()));
  }
}

async function seedProducts() {
  for (const product of SEED_CATALOG_PRODUCTS) {
    await db.collection('products').doc(product.sku).set(product);
  }
}

function makeMockStripe({ sessionId = 'cs_test_m2_001', eventToReturn = null, throwOnVerify = false } = {}) {
  const createSession = vi.fn(async (params) => ({
    id: sessionId,
    url: `https://checkout.stripe.com/c/pay/${sessionId}`,
    ...params,
  }));

  const constructEvent = vi.fn((rawBody, sig) => {
    if (throwOnVerify || sig !== 'valid_sig') {
      throw new Error('Signature verification failed');
    }
    return eventToReturn || JSON.parse(rawBody);
  });

  return {
    checkout: { sessions: { create: createSession } },
    webhooks: { constructEvent },
  };
}

describe('Milestone 2 Checkout, Webhook & Receipt Pipeline (Firestore Emulator)', () => {
  beforeAll(() => {
    if (getApps().length === 0) {
      initializeApp({ projectId: PROJECT_ID });
    }
    db = getFirestore();
  });

  beforeEach(async () => {
    await clearCollections();
    await seedProducts();
  });

  it('createCheckoutSession validates variant/stock, persists 7d-TTL intent, and passes all Stripe Tax/ToS/US-only flags', async () => {
    const stripe = makeMockStripe({ sessionId: 'cs_test_001' });
    const nowMs = Date.UTC(2026, 10, 30, 12, 0, 0);

    const res = await handleCreateCheckoutSession({
      body: {
        items: [
          {
            sku: 'TR-CONF-RING',
            variantId: 'gold',
            quantity: 2,
          },
        ],
        gift: { message: 'Congrats!' },
      },
      db,
      stripe,
      nowMs,
    });

    expect(res.stripeSessionId).toBe('cs_test_001');
    expect(res.checkoutUrl).toBe('https://checkout.stripe.com/c/pay/cs_test_001');

    // Verify Stripe session parameters per TDD §4
    const stripeArgs = stripe.checkout.sessions.create.mock.calls[0][0];
    expect(stripeArgs.shipping_address_collection).toEqual({ allowed_countries: ['US'] });
    expect(stripeArgs.shipping_options[0].shipping_rate_data.tax_code).toBe(SHIPPING_TAX_CODE);
    expect(stripeArgs.shipping_options[0].shipping_rate_data.tax_behavior).toBe('exclusive');
    expect(stripeArgs.shipping_options[0].shipping_rate_data.fixed_amount.amount).toBe(499); // $27.00 < $35.00
    expect(stripeArgs.automatic_tax).toEqual({ enabled: true });
    expect(stripeArgs.consent_collection).toEqual({ terms_of_service: 'required' });
    expect(stripeArgs.allow_promotion_codes).toBe(true);
    expect(stripeArgs.expires_at).toBe(Math.floor(nowMs / 1000) + 1800);

    // Verify Firestore checkout_intents doc
    const intentSnap = await db.collection('checkout_intents').doc(res.intentId).get();
    expect(intentSnap.exists).toBe(true);
    expect(intentSnap.data().status).toBe(CheckoutIntentStatus.OPEN);
    expect(intentSnap.data().subtotalCents).toBe(2700);
    expect(intentSnap.data().shippingCents).toBe(499);
  });

  it('createCheckoutSession rejects invalid/inactive SKU, qty > stockCount, and marketplace-only digital SKU', async () => {
    const stripe = makeMockStripe();

    // Qty > stockCount (TR-CONF-RING gold has stockCount: 3)
    await expect(
      handleCreateCheckoutSession({
        body: { items: [{ sku: 'TR-CONF-RING', variantId: 'gold', quantity: 4 }] },
        db,
        stripe,
      })
    ).rejects.toMatchObject({ statusCode: 409 });

    // Marketplace-only digital SKU (no directCheckout)
    await expect(
      handleCreateCheckoutSession({
        body: { items: [{ sku: 'TR-DIGI-DESI', variantId: 'default', quantity: 1 }] },
        db,
        stripe,
      })
    ).rejects.toMatchObject({ statusCode: 400 });

    // Unknown SKU
    await expect(
      handleCreateCheckoutSession({
        body: { items: [{ sku: 'TR-NOPE', variantId: 'default', quantity: 1 }] },
        db,
        stripe,
      })
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it('stripeWebhook rejects invalid signature with 400 and ignores unpaid sessions', async () => {
    const stripeBad = makeMockStripe({ throwOnVerify: true });
    const badRes = await handleStripeWebhook({
      rawBody: '{}',
      signature: 'bad_sig',
      webhookSecret: WEBHOOK_SECRET,
      hmacPepper: HMAC_PEPPER,
      db,
      stripe: stripeBad,
    });
    expect(badRes.statusCode).toBe(400);

    const unpaidEvent = {
      id: 'evt_unpaid_1',
      type: 'checkout.session.completed',
      data: { object: { id: 'cs_unpaid', payment_status: 'unpaid', currency: 'usd' } },
    };
    const unpaidRes = await handleStripeWebhook({
      rawBody: JSON.stringify(unpaidEvent),
      signature: 'valid_sig',
      webhookSecret: WEBHOOK_SECRET,
      hmacPepper: HMAC_PEPPER,
      db,
      stripe: makeMockStripe({ eventToReturn: unpaidEvent }),
    });
    expect(unpaidRes.statusCode).toBe(200);
    expect(unpaidRes.body.ignoredReason).toBe('unpaid_session');
  });

  it('stripeWebhook atomically creates paid Order, decrements stock once (idempotent replay), and serves sanitized receipt with 24h TTL', async () => {
    const t0 = Date.UTC(2026, 10, 30, 12, 0, 0);
    const stripe = makeMockStripe({ sessionId: 'cs_test_paid_1' });

    const checkout = await handleCreateCheckoutSession({
      body: {
        items: [{ sku: 'TR-CONF-RING', variantId: 'gold', quantity: 2 }],
      },
      db,
      stripe,
      nowMs: t0,
    });

    // Before webhook: getOrderSummary returns { status: 'confirming' }
    const preSummary = await handleGetOrderSummary({
      sessionId: 'cs_test_paid_1',
      db,
      nowMs: t0 + 1000,
    });
    expect(preSummary.statusCode).toBe(200);
    expect(preSummary.body.status).toBe('confirming');

    // Deliver checkout.session.completed webhook
    const completedEvent = {
      id: 'evt_paid_1',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_paid_1',
          payment_status: 'paid',
          currency: 'usd',
          amount_subtotal: 2700,
          amount_total: 3425,
          payment_intent: 'pi_test_paid_1',
          metadata: { intentId: checkout.intentId },
          customer_details: {
            email: 'Maya.Patel@Example.com',
            name: 'Maya Patel',
          },
          shipping_details: {
            name: 'Maya Patel',
            address: {
              line1: '1840 Willow Creek Dr',
              city: 'Portland',
              state: 'OR',
              postal_code: '97205',
              country: 'US',
            },
          },
          total_details: {
            amount_shipping: 499,
            amount_tax: 226,
            amount_discount: 0,
          },
        },
      },
    };

    const wh1 = await handleStripeWebhook({
      rawBody: JSON.stringify(completedEvent),
      signature: 'valid_sig',
      webhookSecret: WEBHOOK_SECRET,
      hmacPepper: HMAC_PEPPER,
      db,
      stripe: makeMockStripe({ eventToReturn: completedEvent }),
      nowMs: t0 + 2000,
    });
    expect(wh1.statusCode).toBe(200);
    expect(wh1.body.handled).toBe(true);
    expect(wh1.body.orderNumber).toMatch(/^TR-26-[0-9A-HJKMNP-TV-Z]{6}$/);
    expect(wh1.body.needsInventoryReview).toBe(false);

    // Replay same event -> duplicate no-op, stock NOT decremented twice
    const wh2 = await handleStripeWebhook({
      rawBody: JSON.stringify(completedEvent),
      signature: 'valid_sig',
      webhookSecret: WEBHOOK_SECRET,
      hmacPepper: HMAC_PEPPER,
      db,
      stripe: makeMockStripe({ eventToReturn: completedEvent }),
      nowMs: t0 + 3000,
    });
    expect(wh2.body.duplicate).toBe(true);

    // Stock decremented from 3 -> 1 (only once!)
    const ringSnap = await db.collection('products').doc('TR-CONF-RING').get();
    const goldVariant = ringSnap.data().directCheckout.variants.find((v) => v.id === 'gold');
    expect(goldVariant.fulfillment.stockCount).toBe(1);

    // Sanitized receipt returned within 24h (zero street address, email, or Stripe IDs)
    const receipt = await handleGetOrderSummary({
      sessionId: 'cs_test_paid_1',
      db,
      nowMs: t0 + 5000,
    });
    expect(receipt.statusCode).toBe(200);
    expect(receipt.body.status).toBe('confirmed');
    expect(receipt.body.customerFirstName).toBe('Maya');
    expect(receipt.body.shippingCity).toBe('Portland');
    expect(receipt.body.shippingState).toBe('OR');
    expect(JSON.stringify(receipt.body)).not.toContain('1840 Willow Creek Dr');
    expect(JSON.stringify(receipt.body)).not.toContain('Maya.Patel@Example.com');
    expect(JSON.stringify(receipt.body)).not.toContain('pi_test_paid_1');

    // After 24h TTL -> 410 Gone directing buyer to /order/lookup
    const expiredReceipt = await handleGetOrderSummary({
      sessionId: 'cs_test_paid_1',
      db,
      nowMs: t0 + 25 * 60 * 60 * 1000,
    });
    expect(expiredReceipt.statusCode).toBe(410);
    expect(expiredReceipt.body.lookupPath).toBe('/order/lookup');
  });

  it('handles concurrent oversell by clamping stock to 0 and setting needsInventoryReview + OVERSELL_FLAGGED', async () => {
    const t0 = Date.UTC(2026, 10, 30, 13, 0, 0);
    const checkout = await handleCreateCheckoutSession({
      body: { items: [{ sku: 'TR-CONF-RING', variantId: 'gold', quantity: 3 }] },
      db,
      stripe: makeMockStripe({ sessionId: 'cs_oversell' }),
      nowMs: t0,
    });

    // Simulate another buyer purchasing 2 units before this webhook arrives (leaving 1)
    const ringRef = db.collection('products').doc('TR-CONF-RING');
    const ringData = (await ringRef.get()).data();
    ringData.directCheckout.variants[0].fulfillment.stockCount = 1;
    await ringRef.set(ringData);

    const oversellEvent = {
      id: 'evt_oversell_1',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_oversell',
          payment_status: 'paid',
          currency: 'usd',
          amount_subtotal: 4050,
          amount_total: 4300,
          payment_intent: 'pi_oversell',
          metadata: { intentId: checkout.intentId },
          customer_details: { email: 'buyer@example.com', name: 'Test Buyer' },
          shipping_details: {
            name: 'Test Buyer',
            address: { line1: '100 Main St', city: 'Austin', state: 'TX', postal_code: '78701', country: 'US' },
          },
          total_details: { amount_shipping: 0, amount_tax: 250, amount_discount: 0 },
        },
      },
    };

    const res = await handleStripeWebhook({
      rawBody: JSON.stringify(oversellEvent),
      signature: 'valid_sig',
      webhookSecret: WEBHOOK_SECRET,
      hmacPepper: HMAC_PEPPER,
      db,
      stripe: makeMockStripe({ eventToReturn: oversellEvent }),
      nowMs: t0 + 1000,
    });
    expect(res.body.needsInventoryReview).toBe(true);

    const updatedRing = (await ringRef.get()).data();
    expect(updatedRing.directCheckout.variants[0].fulfillment.stockCount).toBe(0);

    const order = (await db.collection('orders').doc(res.body.orderId).get()).data();
    expect(order.needsInventoryReview).toBe(true);
    expect(order.fulfillmentEvents.some((e) => e.type === 'OVERSELL_FLAGGED')).toBe(true);
  });

  it('handles checkout.session.expired, charge.refunded (pre-ship cancel), and charge.dispute.created', async () => {
    const t0 = Date.UTC(2026, 10, 30, 14, 0, 0);

    // 1. Expired intent
    const abandoned = await handleCreateCheckoutSession({
      body: { items: [{ sku: 'TR-CONF-GRAD', variantId: 'default', quantity: 1 }] },
      db,
      stripe: makeMockStripe({ sessionId: 'cs_exp' }),
      nowMs: t0,
    });
    const expEvent = {
      id: 'evt_exp_1',
      type: 'checkout.session.expired',
      data: { object: { id: 'cs_exp', metadata: { intentId: abandoned.intentId } } },
    };
    await handleStripeWebhook({
      rawBody: JSON.stringify(expEvent),
      signature: 'valid_sig',
      webhookSecret: WEBHOOK_SECRET,
      hmacPepper: HMAC_PEPPER,
      db,
      stripe: makeMockStripe({ eventToReturn: expEvent }),
      nowMs: t0 + 1000,
    });
    expect((await db.collection('checkout_intents').doc(abandoned.intentId).get()).data().status).toBe(
      CheckoutIntentStatus.EXPIRED
    );

    // 2. Paid order -> full refund before ship -> CANCELLED -> dispute -> DISPUTED
    const paidCheckout = await handleCreateCheckoutSession({
      body: { items: [{ sku: 'TR-CONF-GRAD', variantId: 'default', quantity: 1 }] },
      db,
      stripe: makeMockStripe({ sessionId: 'cs_ref' }),
      nowMs: t0,
    });
    const paidEvent = {
      id: 'evt_ref_paid',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_ref',
          payment_status: 'paid',
          currency: 'usd',
          amount_subtotal: 1150,
          amount_total: 1750,
          payment_intent: 'pi_ref_1',
          metadata: { intentId: paidCheckout.intentId },
          customer_details: { email: 'refund@example.com', name: 'Ref Buyer' },
          shipping_details: {
            name: 'Ref Buyer',
            address: { line1: '200 Oak St', city: 'Austin', state: 'TX', postal_code: '78701', country: 'US' },
          },
          total_details: { amount_shipping: 499, amount_tax: 101, amount_discount: 0 },
        },
      },
    };
    const paidRes = await handleStripeWebhook({
      rawBody: JSON.stringify(paidEvent),
      signature: 'valid_sig',
      webhookSecret: WEBHOOK_SECRET,
      hmacPepper: HMAC_PEPPER,
      db,
      stripe: makeMockStripe({ eventToReturn: paidEvent }),
      nowMs: t0 + 2000,
    });

    const refundEvent = {
      id: 'evt_refund_full',
      type: 'charge.refunded',
      data: { object: { payment_intent: 'pi_ref_1', amount_refunded: 1750 } },
    };
    await handleStripeWebhook({
      rawBody: JSON.stringify(refundEvent),
      signature: 'valid_sig',
      webhookSecret: WEBHOOK_SECRET,
      hmacPepper: HMAC_PEPPER,
      db,
      stripe: makeMockStripe({ eventToReturn: refundEvent }),
      nowMs: t0 + 3000,
    });
    let order = (await db.collection('orders').doc(paidRes.body.orderId).get()).data();
    expect(order.paymentStatus).toBe(PaymentStatus.REFUNDED);
    expect(order.fulfillmentStatus).toBe(FulfillmentStatus.CANCELLED);

    const disputeEvent = {
      id: 'evt_dispute_1',
      type: 'charge.dispute.created',
      data: { object: { payment_intent: 'pi_ref_1', reason: 'fraudulent' } },
    };
    await handleStripeWebhook({
      rawBody: JSON.stringify(disputeEvent),
      signature: 'valid_sig',
      webhookSecret: WEBHOOK_SECRET,
      hmacPepper: HMAC_PEPPER,
      db,
      stripe: makeMockStripe({ eventToReturn: disputeEvent }),
      nowMs: t0 + 4000,
    });
    order = (await db.collection('orders').doc(paidRes.body.orderId).get()).data();
    expect(order.paymentStatus).toBe(PaymentStatus.DISPUTED);
  });

  it('ogMetaRenderer injects escaped OpenGraph product tags for active SKUs and falls back for missing SKUs', async () => {
    const baseHtml = '<html><head><title>Triya</title></head><body></body></html>';
    const hit = await renderProductOgHtml({
      sku: 'TR-CONF-NAME',
      db,
      baseHtml,
    });
    expect(hit.matched).toBe(true);
    expect(hit.html).toContain('property="og:type" content="product"');
    expect(hit.html).toContain('$14.50');
    expect(hit.html).toContain('property="product:price:amount" content="14.50"');

    const miss = await renderProductOgHtml({
      sku: 'TR-DOES-NOT-EXIST',
      db,
      baseHtml,
    });
    expect(miss.matched).toBe(false);
    expect(miss.html).toBe(baseHtml);
  });
});
