import { describe, expect, it } from 'vitest';
import { handleGetOrderSummary } from '../../functions/ecommerce/getOrderSummary.js';
import { renderProductOgHtml } from '../../functions/ecommerce/ogMetaRenderer.js';
import { ShippingCarrier } from '../../shared/schemas/enums.js';
import { ShipmentSchema } from '../../shared/schemas/order.js';
import { buildTrackingUrl } from '../../shared/utils/sanitize.js';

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
});
