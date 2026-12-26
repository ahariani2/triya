import { z } from 'zod';
import {
  CheckoutIntentStatusSchema,
  CurrencySchema,
  FirestoreTimestampSchema,
  FulfillmentEventTypeSchema,
  FulfillmentStatusSchema,
  PaymentStatusSchema,
  ShippingCarrier,
  ShippingCarrierSchema,
  SupportTicketStatusSchema,
} from './enums.js';

const ORDER_NUMBER_REGEX = /^(?:\d{10}|TR-\d{2}-[0-9A-HJKMNP-TV-Z]{6,7})$/;
const US_STATE_REGEX = /^[A-Z]{2}$/;
const US_POSTAL_REGEX = /^\d{5}(-\d{4})?$/;

export const OrderNumberSchema = z
  .string()
  .trim()
  .regex(
    ORDER_NUMBER_REGEX,
    'Expected 10-digit order number (e.g. 2648192045) or legacy TR-26-XXXXXX format'
  );

export const OrderLineItemSnapshotSchema = z
  .object({
    sku: z.string().trim().min(2).max(64),
    title: z.string().trim().min(1).max(200),
    imageUrl: z.string().trim().min(1),
    variantId: z.string().trim().min(1).max(80),
    variantLabel: z.string().trim().min(1).max(120),
    personalizationNote: z.string().trim().max(500).optional(),
    quantity: z.number().int().min(1).max(99),
    unitPriceCents: z.number().int().positive(),
    lineTotalCents: z.number().int().positive(),
    isFinalSale: z.boolean(),
    fulfillmentMode: z.enum(['IN_STOCK', 'MADE_TO_ORDER']).optional(),
  })
  .strict()
  .refine((item) => item.lineTotalCents === item.unitPriceCents * item.quantity, {
    message: 'lineTotalCents must equal unitPriceCents * quantity',
    path: ['lineTotalCents'],
  });

export const GiftOptionsSchema = z
  .object({
    message: z.string().trim().max(500).optional(),
  })
  .strict();

/**
 * Pre-payment ephemeral checkout intent (`checkout_intents/{intentId}`, 7-day TTL).
 */
export const CheckoutIntentSchema = z
  .object({
    intentId: z.string().trim().min(1).max(120),
    stripeSessionId: z.string().trim().min(1).max(200).optional(),
    status: CheckoutIntentStatusSchema,
    currency: CurrencySchema,
    subtotalCents: z.number().int().nonnegative(),
    shippingCents: z.number().int().nonnegative(),
    items: z.array(OrderLineItemSnapshotSchema).min(1).max(25),
    gift: GiftOptionsSchema.optional(),
    policyVersion: z.string().trim().min(1).max(40),
    createdAt: FirestoreTimestampSchema,
    expiresAt: FirestoreTimestampSchema,
  })
  .strict();

export const ShippingAddressSchema = z
  .object({
    recipientName: z.string().trim().min(1).max(160),
    line1: z.string().trim().min(1).max(200),
    line2: z.string().trim().max(200).optional(),
    city: z.string().trim().min(1).max(120),
    state: z.string().trim().regex(US_STATE_REGEX, 'Expected 2-letter uppercase US state code'),
    postalCode: z.string().trim().regex(US_POSTAL_REGEX, 'Expected US ZIP code (5 or 5+4 digits)'),
    country: z.literal('US'),
  })
  .strict();

export const ShipmentSchema = z
  .object({
    shipmentId: z.string().trim().min(1).max(120),
    carrier: ShippingCarrierSchema,
    trackingNumber: z
      .string()
      .trim()
      .min(5)
      .max(64)
      .regex(/^[A-Za-z0-9-]+$/, 'Tracking number must be alphanumeric'),
    trackingUrl: z
      .string()
      .url()
      .refine((u) => u.startsWith('https://'), 'trackingUrl must use https://')
      .nullable(),
    itemSkus: z.array(z.string().trim().min(2).max(64)).min(1).optional(),
    shippedAt: FirestoreTimestampSchema,
    deliveredAt: FirestoreTimestampSchema.optional(),
  })
  .strict()
  .refine((s) => s.carrier === ShippingCarrier.OTHER || s.trackingUrl !== null, {
    message: 'trackingUrl is required for standard carriers',
    path: ['trackingUrl'],
  });

export const FulfillmentEventSchema = z
  .object({
    type: FulfillmentEventTypeSchema,
    label: z.string().trim().min(1).max(200),
    note: z.string().trim().max(500).optional(),
    actor: z.string().trim().min(1).max(160),
    at: z.number().int().positive(),
  })
  .strict();

/**
 * Paid order document (`orders/{orderId}`, TDD v2.1 §2.3).
 * Strictly non-null buyer, shipping, and consent fields.
 */
export const OrderDocSchema = z
  .object({
    orderId: z.string().trim().min(1).max(120),
    orderNumber: OrderNumberSchema,
    paymentStatus: PaymentStatusSchema,
    fulfillmentStatus: FulfillmentStatusSchema,

    customerEmail: z.string().trim().email(),
    customerEmailNormalized: z
      .string()
      .trim()
      .email()
      .refine((v) => v === v.toLowerCase(), 'customerEmailNormalized must be lowercase'),
    customerEmailHmac: z.string().trim().min(32).max(128),
    customerName: z.string().trim().min(1).max(160),
    customerPhone: z.string().trim().min(7).max(32).optional(),
    shippingAddress: ShippingAddressSchema,

    currency: CurrencySchema,
    subtotalCents: z.number().int().nonnegative(),
    shippingCents: z.number().int().nonnegative(),
    taxCents: z.number().int().nonnegative(),
    discountCents: z.number().int().nonnegative(),
    grandTotalCents: z.number().int().nonnegative(),
    refundedCents: z.number().int().nonnegative(),
    pendingRefundCents: z.number().int().nonnegative().optional(),
    pendingRefundKeys: z.array(z.string().trim().min(1)).optional(),

    items: z.array(OrderLineItemSnapshotSchema).min(1),
    gift: GiftOptionsSchema.optional(),

    tosAcceptedAt: FirestoreTimestampSchema,
    policyVersion: z.string().trim().min(1).max(40),
    promisedShipByDate: FirestoreTimestampSchema,

    shipments: z.array(ShipmentSchema),
    fulfillmentEvents: z.array(FulfillmentEventSchema).min(1),
    needsInventoryReview: z.boolean(),
    delayNoticeSentAt: FirestoreTimestampSchema.optional(),

    stripeSessionId: z.string().trim().min(1).max(200),
    stripePaymentIntentId: z.string().trim().min(1).max(200),
    stripeCustomerId: z.string().trim().min(1).max(200).optional(),

    createdAt: FirestoreTimestampSchema,
    paidAt: FirestoreTimestampSchema,
    updatedAt: FirestoreTimestampSchema,
    receiptAccessExpiresAt: FirestoreTimestampSchema,
  })
  .strict()
  .refine((order) => order.refundedCents <= order.grandTotalCents, {
    message: 'refundedCents cannot exceed grandTotalCents',
    path: ['refundedCents'],
  });

export const SupportDiagnosticsSchema = z
  .object({
    route: z.string().trim().max(240).optional(),
    screenContext: z.string().trim().max(120).optional(),
    supportTopic: z.string().trim().max(80).optional(),
    orderNumber: z.string().trim().max(40).optional(),
    recentErrors: z.array(z.string().max(500)).max(20).optional(),
    userAgent: z.string().trim().max(300).optional(),
    viewport: z.string().trim().max(40).optional(),
    appVersion: z.string().trim().max(40).optional(),
  })
  .strict();

/**
 * Support ticket (`support_tickets/{ticketId}`, TDD v2.1 §2.5).
 */
export const SupportTicketSchema = z
  .object({
    ticketId: z.string().trim().min(1).max(120),
    email: z.string().trim().email().optional(),
    emailNormalized: z
      .string()
      .trim()
      .email()
      .refine((v) => v === v.toLowerCase(), 'emailNormalized must be lowercase')
      .optional(),
    message: z.string().trim().min(1).max(2000),
    status: SupportTicketStatusSchema,
    diagnostics: SupportDiagnosticsSchema,
    createdAt: FirestoreTimestampSchema,
    expiresAt: FirestoreTimestampSchema.optional(),
  })
  .strict();

/**
 * Customer CRM index (`customers/{emailHmac}`, TDD v2.1 §2.4).
 * Gift recipient shipping addresses are never stored here.
 */
export const CustomerCrmSchema = z
  .object({
    emailHmac: z.string().trim().min(32).max(128),
    email: z.string().trim().email(),
    emailNormalized: z
      .string()
      .trim()
      .email()
      .refine((v) => v === v.toLowerCase(), 'emailNormalized must be lowercase'),
    name: z.string().trim().min(1).max(160),
    phone: z.string().trim().min(7).max(32).optional(),
    orderCount: z.number().int().nonnegative(),
    lifetimeSpendCents: z.number().int().nonnegative(),
    countedOrderIds: z.array(z.string().trim().min(1)),
    countedRefundIds: z.array(z.string().trim().min(1)),
    lastOrderAt: FirestoreTimestampSchema.optional(),
    anonymized: z.boolean().optional(),
    createdAt: FirestoreTimestampSchema,
    updatedAt: FirestoreTimestampSchema,
  })
  .strict();
