import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { SEED_CATALOG_PRODUCTS } from '../../shared/data/seedCatalog.js';
import { CheckoutIntentStatus, ShippingCarrier } from '../../shared/schemas/enums.js';
import { ShipmentSchema } from '../../shared/schemas/order.js';
import { computeEstimatedDeliveryRange } from '../../shared/utils/deliveryEstimate.js';
import { buildTrackingUrl } from '../../shared/utils/sanitize.js';
import { handleCreateCheckoutSession } from '../../functions/ecommerce/createCheckoutSession.js';
import { buildBuyerOrderConfirmationEmail } from '../../functions/ecommerce/emailTemplates.js';
import { handleGetOrderSummary } from '../../functions/ecommerce/getOrderSummary.js';
import { handleLookupOrder } from '../../functions/ecommerce/lookupOrder.js';
import {
  DEFAULT_OG_ORIGIN,
  renderProductOgHtml,
  resolveSafeOgOrigin,
} from '../../functions/ecommerce/ogMetaRenderer.js';
import { handleStripeWebhook } from '../../functions/ecommerce/stripeWebhook.js';

function makeOrderDb(orderDoc) {
  return {
    collection: (name) => ({
      where: () => ({
        limit: () => ({
          get: async () =>
            name === 'orders' && orderDoc
              ? { empty: false, docs: [{ data: () => orderDoc }] }
              : { empty: true, docs: [] },
        }),
      }),
    }),
  };
}

function makeProductDb(productDoc) {
  return {
    collection: () => ({
      doc: () => ({
        get: async () =>
          productDoc
            ? { exists: true, id: productDoc.sku, data: () => productDoc }
            : { exists: false },
      }),
    }),
  };
}

describe('Medium audit fixes', () => {
  it('getOrderSummary fails closed (410) when receiptAccessExpiresAt is missing', async () => {
    const db = makeOrderDb({
      orderNumber: 'TR-26-ABC123',
      paymentStatus: 'PAID',
      fulfillmentStatus: 'NEW',
      customerName: 'Ananya Sharma',
      shippingAddress: { city: 'Austin', state: 'TX' },
      currency: 'USD',
      subtotalCents: 2000,
      shippingCents: 499,
      taxCents: 165,
      discountCents: 0,
      grandTotalCents: 2664,
      items: [],
      // receiptAccessExpiresAt intentionally omitted
    });

    const res = await handleGetOrderSummary({ sessionId: 'cs_test_missing_exp', db });
    expect(res.statusCode).toBe(410);
    expect(res.body.status).toBe('expired');
  });

  it('getOrderSummary masks shippingCity and shippingState when order.gift?.isGift is true', async () => {
    const future = new Date(Date.now() + 60 * 60 * 1000);
    const giftDb = makeOrderDb({
      orderNumber: 'TR-26-GIFT99',
      paymentStatus: 'PAID',
      fulfillmentStatus: 'NEW',
      customerName: 'Priya Patel',
      shippingAddress: { city: 'Seattle', state: 'WA' },
      gift: { isGift: true, message: 'Happy Birthday!' },
      currency: 'USD',
      subtotalCents: 2500,
      shippingCents: 499,
      taxCents: 200,
      discountCents: 0,
      grandTotalCents: 3199,
      items: [],
      receiptAccessExpiresAt: future,
    });

    const giftRes = await handleGetOrderSummary({ sessionId: 'cs_test_gift', db: giftDb });
    expect(giftRes.statusCode).toBe(200);
    expect(giftRes.body.isGift).toBe(true);
    expect(giftRes.body.shippingCity).toBeNull();
    expect(giftRes.body.shippingState).toBeNull();

    const normalDb = makeOrderDb({
      orderNumber: 'TR-26-NORM99',
      paymentStatus: 'PAID',
      fulfillmentStatus: 'NEW',
      customerName: 'Priya Patel',
      shippingAddress: { city: 'Austin', state: 'TX' },
      currency: 'USD',
      subtotalCents: 2500,
      shippingCents: 499,
      taxCents: 200,
      discountCents: 0,
      grandTotalCents: 3199,
      items: [],
      receiptAccessExpiresAt: future,
    });

    const normalRes = await handleGetOrderSummary({ sessionId: 'cs_test_normal', db: normalDb });
    expect(normalRes.statusCode).toBe(200);
    expect(normalRes.body.isGift).toBe(false);
    expect(normalRes.body.shippingCity).toBe('Austin');
    expect(normalRes.body.shippingState).toBe('TX');
  });

  it('ogMetaRenderer resolves root-relative og:image paths to absolute https://triyadesigns.com/... URLs', async () => {
    const db = makeProductDb({
      sku: 'TR-REL-IMG',
      title: 'Custom Foil Confetti',
      subtitle: 'Handcrafted celebration confetti',
      active: true,
      tags: ['Confetti'],
      media: [
        {
          id: 'm1',
          url: '/images/confetti-gold.jpg',
          alt: 'Gold confetti',
          isPrimary: true,
        },
      ],
      externalListings: [
        {
          platform: 'ETSY',
          url: 'https://triyadesigns.etsy.com/listing/123',
          format: 'PHYSICAL',
        },
      ],
      compliance: { stripeTaxCode: 'txcd_99999999', isFinalSale: true },
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await renderProductOgHtml({
      sku: 'TR-REL-IMG',
      db,
      baseHtml: '<html><head></head><body></body></html>',
    });

    expect(res.matched).toBe(true);
    expect(res.html).toContain(
      '<meta property="og:image" content="https://triyadesigns.com/images/confetti-gold.jpg" />'
    );
  });

  it('reconciles OTHER carrier nullable trackingUrl between buildTrackingUrl and ShipmentSchema', () => {
    const otherUrl = buildTrackingUrl(ShippingCarrier.OTHER, 'LOCAL-99881');
    expect(otherUrl).toBeNull();

    const otherParsed = ShipmentSchema.safeParse({
      shipmentId: 'shp_other_1',
      carrier: ShippingCarrier.OTHER,
      trackingNumber: 'LOCAL-99881',
      trackingUrl: otherUrl,
      shippedAt: new Date(),
    });
    expect(otherParsed.success).toBe(true);

    // Standard carrier with null trackingUrl must still be rejected
    const uspsNullParsed = ShipmentSchema.safeParse({
      shipmentId: 'shp_usps_bad',
      carrier: ShippingCarrier.USPS,
      trackingNumber: '9400111899223847561209',
      trackingUrl: null,
      shippedAt: new Date(),
    });
    expect(uspsNullParsed.success).toBe(false);
  });

  it('ogMetaRenderer guards against SSRF/XSS by validating origins and defaulting to https://triyadesigns.com', async () => {
    expect(resolveSafeOgOrigin('https://evil.com')).toBe(DEFAULT_OG_ORIGIN);
    expect(resolveSafeOgOrigin('http://169.254.169.254')).toBe(DEFAULT_OG_ORIGIN);
    expect(resolveSafeOgOrigin('https://triya-designs-evil.web.app')).toBe(DEFAULT_OG_ORIGIN);
    expect(resolveSafeOgOrigin('javascript:alert(1)')).toBe(DEFAULT_OG_ORIGIN);
    expect(resolveSafeOgOrigin('https://triya-designs.web.app')).toBe('https://triya-designs.web.app');
    expect(resolveSafeOgOrigin('https://triya-designs--preview-1.web.app')).toBe(
      'https://triya-designs--preview-1.web.app'
    );

    const db = makeProductDb({
      sku: 'TR-SSRF-TEST',
      title: 'Gold Confetti',
      subtitle: 'Handcrafted confetti',
      active: true,
      tags: ['Confetti'],
      media: [{ id: 'm1', url: '/images/confetti.jpg', alt: 'Confetti', isPrimary: true }],
      externalListings: [
        { platform: 'ETSY', url: 'https://triyadesigns.etsy.com/listing/123', format: 'PHYSICAL' },
      ],
      compliance: { stripeTaxCode: 'txcd_99999999', isFinalSale: true },
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await renderProductOgHtml({
      sku: 'TR-SSRF-TEST',
      db,
      baseHtml: '<html><head></head><body></body></html>',
      origin: 'https://attacker.example/evil" onclick="alert(1)',
    });

    expect(res.matched).toBe(true);
    expect(res.html).toContain(
      '<meta property="og:image" content="https://triyadesigns.com/images/confetti.jpg" />'
    );
    expect(res.html).toContain(
      '<meta property="og:url" content="https://triyadesigns.com/product/TR-SSRF-TEST" />'
    );
    expect(res.html).not.toContain('attacker.example');
  });

  it('enforces strict admin CORS regex, origin SSRF guard, rightmost client IP, and masked 500 errors in functions/index.js', () => {
    const previewRegex = /^https:\/\/triya-designs--[a-z0-9-]+\.web\.app$/;
    expect(previewRegex.test('https://triya-designs--pr-42.web.app')).toBe(true);
    expect(previewRegex.test('https://triya-designs-evil.web.app')).toBe(false);
    expect(previewRegex.test('https://triya-designs.evil.web.app')).toBe(false);

    const indexSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'functions/index.js'),
      'utf8'
    );
    expect(indexSrc).toContain("'https://admin.triyadesigns.com'");
    expect(indexSrc).toContain("'https://triya-designs.web.app'");
    expect(indexSrc).toContain('/^https:\\/\\/triya-designs--[a-z0-9-]+\\.web\\.app$/');
    expect(indexSrc).toContain("process.env.FUNCTIONS_EMULATOR === 'true'");
    expect(indexSrc).not.toContain('/^https:\\/\\/triya-designs.*\\.web\\.app$/');
    expect(indexSrc).toContain('isAllowedCheckoutOrigin(rawOrigin)');
    expect(indexSrc).toContain('parts[parts.length - 1]');
    expect(indexSrc).toContain("'An unexpected error occurred. Please try again.'");
  });

  it('getOrderSummary returns paidAt, createdAt, shippingTier, and fulfillmentMode matching emailTemplates delivery estimate', async () => {
    const future = new Date(Date.now() + 60 * 60 * 1000);
    const paidAt = new Date('2026-12-14T15:00:00Z');
    const createdAt = new Date('2026-12-14T14:58:00Z');
    const orderDoc = {
      orderId: 'ord_sync_1',
      orderNumber: '2648192045',
      paymentStatus: 'PAID',
      fulfillmentStatus: 'NEW',
      customerName: 'Ananya Sharma',
      customerEmail: 'ananya@example.com',
      shippingAddress: { city: 'Austin', state: 'TX' },
      currency: 'USD',
      subtotalCents: 2100,
      shippingCents: 499,
      taxCents: 173,
      discountCents: 0,
      grandTotalCents: 2772,
      paidAt,
      createdAt,
      shippingTier: 'STANDARD',
      items: [
        {
          sku: 'TR-CONF-NAME',
          title: 'Custom Name Confetti',
          imageUrl: 'https://triyadesigns.com/img.jpg',
          variantLabel: '100 Pieces',
          quantity: 1,
          unitPriceCents: 2100,
          lineTotalCents: 2100,
          isFinalSale: true,
          fulfillmentMode: 'MADE_TO_ORDER',
        },
      ],
      receiptAccessExpiresAt: future,
    };

    const summaryRes = await handleGetOrderSummary({
      sessionId: 'cs_test_sync',
      db: makeOrderDb(orderDoc),
    });
    expect(summaryRes.statusCode).toBe(200);
    expect(summaryRes.body.paidAt).toBe(paidAt.toISOString());
    expect(summaryRes.body.createdAt).toBe(createdAt.toISOString());
    expect(summaryRes.body.shippingTier).toBe('STANDARD');
    expect(summaryRes.body.items[0].fulfillmentMode).toBe('MADE_TO_ORDER');
    expect(summaryRes.body.items[0].isFinalSale).toBe(true);

    const frontendEst = computeEstimatedDeliveryRange({
      items: summaryRes.body.items,
      shippingTier: summaryRes.body.shippingTier,
      orderDate: summaryRes.body.paidAt || summaryRes.body.createdAt,
    });
    const email = buildBuyerOrderConfirmationEmail(orderDoc);
    expect(email.html).toContain(frontendEst.label);
  });

  it('createCheckoutSession persists variant.fulfillment.mode on checkout_intents items', async () => {
    const product = structuredClone(
      SEED_CATALOG_PRODUCTS.find((p) => p.sku === 'TR-CONF-RING')
    );
    let savedIntent = null;
    const db = {
      collection: (name) => ({
        doc: () => ({
          get: async () =>
            name === 'products'
              ? { exists: true, id: product.sku, data: () => product }
              : { exists: false },
          set: async (doc) => {
            savedIntent = doc;
          },
          update: async () => {},
        }),
      }),
    };
    const stripe = {
      checkout: {
        sessions: {
          create: async () => ({ id: 'cs_mode_1', url: 'https://checkout.stripe.com/pay/cs_mode_1' }),
        },
      },
    };

    await handleCreateCheckoutSession({
      body: { items: [{ sku: 'TR-CONF-RING', variantId: 'gold', quantity: 1 }] },
      db,
      stripe,
      origin: 'https://triyadesigns.com',
    });

    expect(savedIntent.items[0].fulfillmentMode).toBe('IN_STOCK');
  });

  it('lookupOrder rejects invalid orderNumber formats with 400 before querying Firestore', async () => {
    const querySpy = vi.fn();
    const db = {
      collection: (name) => {
        if (name === 'orders') querySpy();
        return {
          where: () => ({ where: () => ({ limit: () => ({ get: async () => ({ empty: true, docs: [] }) }) }) }),
        };
      },
    };

    const res = await handleLookupOrder({
      body: { orderNumber: 'INVALID_ID', email: 'buyer@example.com' },
      db,
    });
    expect(res.statusCode).toBe(400);
    expect(querySpy).not.toHaveBeenCalled();
  });

  it('stripeWebhook retries orderNumber generation on collision (up to 5 attempts)', async () => {
    const product = structuredClone(
      SEED_CATALOG_PRODUCTS.find((p) => p.sku === 'TR-CONF-RING')
    );
    const docs = {
      products: new Map([['TR-CONF-RING', product]]),
      checkout_intents: new Map([
        [
          'int_coll',
          {
            intentId: 'int_coll',
            status: CheckoutIntentStatus.OPEN,
            subtotalCents: 1350,
            shippingCents: 499,
            policyVersion: '2026-11-v1',
            items: [
              {
                sku: 'TR-CONF-RING',
                title: product.title,
                imageUrl: product.media[0].url,
                variantId: 'gold',
                variantLabel: 'Gold Glitter',
                quantity: 1,
                unitPriceCents: 1350,
                lineTotalCents: 1350,
                isFinalSale: true,
              },
            ],
          },
        ],
      ]),
      orders: new Map([['ord_existing', { orderId: 'ord_existing', orderNumber: '2600000001' }]]),
      processed_stripe_events: new Map(),
      customers: new Map(),
    };

    const db = {
      collection: (name) => ({
        doc: (id) => ({
          path: `${name}/${id}`,
          id,
          get: async () => ({
            exists: docs[name].has(id),
            id,
            data: () => docs[name].get(id),
          }),
        }),
        where: (field, _op, value) => ({
          limit: () => ({
            get: async () => {
              const matches = [...docs[name].entries()]
                .filter(([, d]) => d?.[field] === value)
                .map(([id, d]) => ({ id, data: () => d }));
              return { empty: matches.length === 0, docs: matches };
            },
          }),
        }),
      }),
      runTransaction: async (fn) => {
        const tx = {
          get: (target) => target.get(),
          set: (ref, data) => {
            const [col, id] = ref.path.split('/');
            docs[col].set(id, data);
          },
          update: (ref, data) => {
            const [col, id] = ref.path.split('/');
            docs[col].set(id, { ...docs[col].get(id), ...data });
          },
        };
        return fn(tx);
      },
    };

    const evt = {
      id: 'evt_coll_1',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_coll_1',
          payment_status: 'paid',
          currency: 'usd',
          amount_subtotal: 1350,
          amount_total: 2000,
          payment_intent: 'pi_coll_1',
          metadata: { intentId: 'int_coll' },
          customer_details: { email: 'buyer@example.com', name: 'Buyer' },
          shipping_details: {
            name: 'Buyer',
            address: { line1: '1 Main St', city: 'Austin', state: 'TX', postal_code: '78701' },
          },
          total_details: { amount_shipping: 499, amount_tax: 151, amount_discount: 0 },
        },
      },
    };

    const genOrderNumber = vi
      .fn()
      .mockReturnValueOnce('2600000001') // collides!
      .mockReturnValueOnce('2600000001') // collides!
      .mockReturnValueOnce('2600000002'); // unique!

    const res = await handleStripeWebhook({
      rawBody: '{}',
      signature: 'sig',
      webhookSecret: 'sec',
      hmacPepper: 'pep',
      db,
      stripe: { webhooks: { constructEvent: () => evt } },
      generateOrderNumberFn: genOrderNumber,
      nowMs: 1_700_000_000_000,
    });

    expect(genOrderNumber).toHaveBeenCalledTimes(3);
    expect(res.body.orderNumber).toBe('2600000002');
  });
});
