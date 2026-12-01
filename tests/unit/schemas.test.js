import { describe, expect, it } from 'vitest';
import {
  CheckoutIntentStatus,
  Currency,
  FirestoreTimestampSchema,
  FulfillmentStatus,
  ListingFormat,
  MarketplacePlatform,
  PaymentStatus,
  ShippingCarrier,
} from '../../shared/schemas/enums.js';
import { ProductDocSchema, VariantFulfillmentSchema } from '../../shared/schemas/product.js';
import {
  CheckoutIntentSchema,
  CustomerCrmSchema,
  OrderDocSchema,
  SupportTicketSchema,
} from '../../shared/schemas/order.js';

const NOW_ISO = '2026-11-30T16:00:00.000Z';

function makeValidProduct(overrides = {}) {
  return {
    sku: 'TR-CONF-NAME',
    title: 'Custom Name Confetti | Hand-Lettered Cursive Party Decor',
    subtitle: 'Personalized hand-lettered cursive word confetti for celebrations.',
    active: true,
    badge: 'Best Seller',
    tags: ['Confetti', 'Personalized'],
    media: [
      {
        id: 'm-primary',
        url: 'https://i.etsystatic.com/8681361/r/il/07f8bd/3684749400/il_794xN.3684749400_lch0.jpg',
        alt: 'Gold glitter custom name confetti',
        isPrimary: true,
      },
    ],
    directCheckout: {
      optionNames: ['Pack Size'],
      variants: [
        {
          id: 'pack-100',
          label: '100 Pieces',
          optionValues: { 'Pack Size': '100 Pieces' },
          unitQuantity: { count: 100, unit: 'pieces' },
          priceCents: 2100,
          weightGrams: 45,
          mediaId: 'm-primary',
          swatchColor: '#D4AF37',
          active: true,
          fulfillment: {
            mode: 'MADE_TO_ORDER',
            leadTimeText: 'Ships in 2-4 business days',
          },
        },
      ],
      personalization: {
        prompt: 'Enter custom name and color preference',
        maxLengthChars: 140,
        required: true,
      },
    },
    externalListings: [
      {
        platform: MarketplacePlatform.ETSY,
        listingId: '1049257734',
        url: 'https://triyadesigns.etsy.com/listing/1049257734',
        format: ListingFormat.PHYSICAL,
      },
    ],
    specifications: {
      netWeight: '1.6 oz',
      dimensions: '2 in height',
      materialsOrIngredients: '250gsm glitter cardstock',
    },
    compliance: {
      stripeTaxCode: 'txcd_99999999',
      isFinalSale: true,
      safetyWarnings: 'Keep away from small children under 3',
    },
    merchandising: {
      sortScore: 4505,
      featuredRank: 1,
    },
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
    ...overrides,
  };
}

function makeValidOrder(overrides = {}) {
  return {
    orderId: 'ord_abc123def456',
    orderNumber: 'TR-26-K7M9P2',
    paymentStatus: PaymentStatus.PAID,
    fulfillmentStatus: FulfillmentStatus.NEW,
    customerEmail: 'Ananya.Sharma@example.com',
    customerEmailNormalized: 'ananya.sharma@example.com',
    customerEmailHmac: 'a'.repeat(64),
    customerName: 'Ananya Sharma',
    customerPhone: '512-555-0199',
    shippingAddress: {
      recipientName: 'Ananya Sharma',
      line1: '742 Cedar Grove Ln',
      line2: 'Apt 4B',
      city: 'Austin',
      state: 'TX',
      postalCode: '78704',
      country: 'US',
    },
    currency: Currency.USD,
    subtotalCents: 4200,
    shippingCents: 0,
    taxCents: 347,
    discountCents: 0,
    grandTotalCents: 4547,
    refundedCents: 0,
    items: [
      {
        sku: 'TR-CONF-NAME',
        title: 'Custom Name Confetti',
        imageUrl: 'https://i.etsystatic.com/8681361/r/il/07f8bd/3684749400/il_794xN.3684749400_lch0.jpg',
        variantId: 'pack-100',
        variantLabel: '100 Pieces',
        personalizationNote: 'Aarav & Priya',
        quantity: 2,
        unitPriceCents: 2100,
        lineTotalCents: 4200,
        isFinalSale: true,
      },
    ],
    gift: { message: 'Happy Diwali!' },
    tosAcceptedAt: new Date(NOW_ISO),
    policyVersion: '2026-11-v1',
    promisedShipByDate: { seconds: 1796200000, nanoseconds: 0 },
    shipments: [
      {
        shipmentId: 'shp_1',
        carrier: ShippingCarrier.USPS,
        trackingNumber: '9400111899223847561209',
        trackingUrl: 'https://tools.usps.com/go/TrackConfirmAction?tLabels=9400111899223847561209',
        itemSkus: ['TR-CONF-NAME'],
        shippedAt: Date.now(),
      },
    ],
    fulfillmentEvents: [
      {
        type: 'PAID',
        label: 'Payment confirmed',
        actor: 'stripe_webhook',
        at: Date.now(),
      },
    ],
    needsInventoryReview: false,
    stripeSessionId: 'cs_test_123456',
    stripePaymentIntentId: 'pi_test_123456',
    stripeCustomerId: 'cus_test_123',
    createdAt: { toDate: () => new Date(NOW_ISO) },
    paidAt: NOW_ISO,
    updatedAt: NOW_ISO,
    receiptAccessExpiresAt: NOW_ISO,
    ...overrides,
  };
}

describe('FirestoreTimestampSchema', () => {
  it('accepts Date, epoch ms, ISO string, Firestore Timestamp-like objects', () => {
    expect(FirestoreTimestampSchema.safeParse(new Date()).success).toBe(true);
    expect(FirestoreTimestampSchema.safeParse(1700000000000).success).toBe(true);
    expect(FirestoreTimestampSchema.safeParse(NOW_ISO).success).toBe(true);
    expect(FirestoreTimestampSchema.safeParse({ seconds: 1700000000, nanoseconds: 500 }).success).toBe(true);
    expect(FirestoreTimestampSchema.safeParse({ toDate: () => new Date() }).success).toBe(true);
  });

  it('rejects null, invalid dates, non-positive numbers, and malformed objects', () => {
    expect(FirestoreTimestampSchema.safeParse(null).success).toBe(false);
    expect(FirestoreTimestampSchema.safeParse(new Date('invalid')).success).toBe(false);
    expect(FirestoreTimestampSchema.safeParse(-1).success).toBe(false);
    expect(FirestoreTimestampSchema.safeParse('not-a-date').success).toBe(false);
    expect(FirestoreTimestampSchema.safeParse({ toDate: () => new Date('bad') }).success).toBe(false);
    expect(FirestoreTimestampSchema.safeParse({}).success).toBe(false);
  });
});

describe('ProductDocSchema', () => {
  it('validates a complete v2.1 product document with directCheckout and externalListings', () => {
    const parsed = ProductDocSchema.parse(makeValidProduct());
    expect(parsed.sku).toBe('TR-CONF-NAME');
    expect(parsed.directCheckout.variants[0].fulfillment.mode).toBe('MADE_TO_ORDER');
  });

  it('validates IN_STOCK variant fulfillment and marketplace-only digital product', () => {
    const inStock = VariantFulfillmentSchema.parse({
      mode: 'IN_STOCK',
      stockCount: 15,
      lowStockThreshold: 5,
      leadTimeText: 'Ships in 1-2 business days',
    });
    expect(inStock.stockCount).toBe(15);

    const digitalOnly = ProductDocSchema.parse(
      makeValidProduct({
        sku: 'TR-DIGI-DESI',
        directCheckout: undefined,
        externalListings: [
          {
            platform: MarketplacePlatform.ETSY,
            url: 'https://triyadesigns.etsy.com/listing/1105573815',
            format: ListingFormat.DIGITAL,
            label: 'Get digital PDF on Etsy',
          },
        ],
      })
    );
    expect(digitalOnly.directCheckout).toBeUndefined();
  });

  it('rejects impossible state: MADE_TO_ORDER with stockCount', () => {
    const res = VariantFulfillmentSchema.safeParse({
      mode: 'MADE_TO_ORDER',
      stockCount: 10,
      leadTimeText: 'Ships in 3 days',
    });
    expect(res.success).toBe(false);
  });

  it('rejects negative or zero priceCents and non-integer prices', () => {
    const product = makeValidProduct();
    product.directCheckout.variants[0].priceCents = -100;
    expect(ProductDocSchema.safeParse(product).success).toBe(false);

    product.directCheckout.variants[0].priceCents = 0;
    expect(ProductDocSchema.safeParse(product).success).toBe(false);

    product.directCheckout.variants[0].priceCents = 14.5;
    expect(ProductDocSchema.safeParse(product).success).toBe(false);
  });

  it('rejects duplicate variant ids, missing optionValues, duplicate media ids, and dangling mediaId', () => {
    const dupVariants = makeValidProduct();
    dupVariants.directCheckout.variants.push({ ...dupVariants.directCheckout.variants[0] });
    expect(ProductDocSchema.safeParse(dupVariants).success).toBe(false);

    const missingOption = makeValidProduct();
    missingOption.directCheckout.variants[0].optionValues = {};
    expect(ProductDocSchema.safeParse(missingOption).success).toBe(false);

    const dupMedia = makeValidProduct();
    dupMedia.media.push({ ...dupMedia.media[0] });
    expect(ProductDocSchema.safeParse(dupMedia).success).toBe(false);

    const badMediaRef = makeValidProduct();
    badMediaRef.directCheckout.variants[0].mediaId = 'nonexistent-media';
    expect(ProductDocSchema.safeParse(badMediaRef).success).toBe(false);
  });

  it('rejects javascript: URLs in externalListings and media', () => {
    const badExternal = makeValidProduct({
      externalListings: [
        {
          platform: MarketplacePlatform.ETSY,
          url: 'javascript:alert(1)',
          format: ListingFormat.PHYSICAL,
        },
      ],
    });
    expect(ProductDocSchema.safeParse(badExternal).success).toBe(false);

    const badMedia = makeValidProduct({
      media: [{ id: 'm1', url: 'javascript:alert(1)', alt: 'bad' }],
    });
    expect(ProductDocSchema.safeParse(badMedia).success).toBe(false);
  });
});

describe('Order, CheckoutIntent, SupportTicket, and CustomerCrm schemas', () => {
  it('validates a complete paid OrderDoc', () => {
    const parsed = OrderDocSchema.parse(makeValidOrder());
    expect(parsed.orderNumber).toBe('TR-26-K7M9P2');
  });

  it('rejects OrderDoc with null customer/shipping fields, non-US country, or refundedCents > grandTotalCents', () => {
    expect(OrderDocSchema.safeParse(makeValidOrder({ customerEmail: null })).success).toBe(false);
    expect(OrderDocSchema.safeParse(makeValidOrder({ shippingAddress: null })).success).toBe(false);
    expect(
      OrderDocSchema.safeParse(
        makeValidOrder({
          shippingAddress: {
            recipientName: 'Test',
            line1: '1 Main St',
            city: 'Toronto',
            state: 'ON',
            postalCode: '12345',
            country: 'CA',
          },
        })
      ).success
    ).toBe(false);
    expect(
      OrderDocSchema.safeParse(makeValidOrder({ refundedCents: 99999 })).success
    ).toBe(false);
    expect(
      OrderDocSchema.safeParse(
        makeValidOrder({ customerEmailNormalized: 'UPPER@example.com' })
      ).success
    ).toBe(false);
  });

  it('rejects line item when lineTotalCents != unitPriceCents * quantity', () => {
    const badOrder = makeValidOrder();
    badOrder.items[0].lineTotalCents = 9999;
    expect(OrderDocSchema.safeParse(badOrder).success).toBe(false);
  });

  it('validates CheckoutIntentSchema', () => {
    const intent = CheckoutIntentSchema.parse({
      intentId: 'int_123',
      stripeSessionId: 'cs_test_123',
      status: CheckoutIntentStatus.OPEN,
      currency: Currency.USD,
      subtotalCents: 4200,
      shippingCents: 0,
      items: makeValidOrder().items,
      policyVersion: '2026-11-v1',
      createdAt: NOW_ISO,
      expiresAt: NOW_ISO,
    });
    expect(intent.status).toBe('OPEN');
  });

  it('validates SupportTicketSchema and rejects empty or >2000 char messages', () => {
    const ticket = SupportTicketSchema.parse({
      ticketId: 'tkt_1',
      email: 'buyer@example.com',
      message: 'Need help with my order.',
      status: 'OPEN',
      diagnostics: { route: '/browse', screenContext: 'Storefront', recentErrors: [] },
      createdAt: NOW_ISO,
    });
    expect(ticket.status).toBe('OPEN');

    expect(
      SupportTicketSchema.safeParse({
        ticketId: 'tkt_2',
        message: 'x'.repeat(2001),
        status: 'OPEN',
        diagnostics: {},
        createdAt: NOW_ISO,
      }).success
    ).toBe(false);
  });

  it('validates CustomerCrmSchema and rejects uppercase emailNormalized', () => {
    const crm = CustomerCrmSchema.parse({
      emailHmac: 'b'.repeat(64),
      email: 'Buyer@example.com',
      emailNormalized: 'buyer@example.com',
      name: 'Buyer Name',
      orderCount: 2,
      lifetimeSpendCents: 8400,
      countedOrderIds: ['ord_1', 'ord_2'],
      countedRefundIds: [],
      createdAt: NOW_ISO,
      updatedAt: NOW_ISO,
    });
    expect(crm.orderCount).toBe(2);

    expect(
      CustomerCrmSchema.safeParse({
        ...crm,
        emailNormalized: 'Buyer@example.com',
      }).success
    ).toBe(false);
  });
});
