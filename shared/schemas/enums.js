import { z } from 'zod';

/**
 * Shared enums and primitive validators matching TDD v2.1 §2.
 * Serialized as uppercase string constants in Firestore.
 */

export const Currency = Object.freeze({
  USD: 'USD',
});
export const CurrencySchema = z.enum([Currency.USD]);

export const MarketplacePlatform = Object.freeze({
  ETSY: 'ETSY',
  AMAZON: 'AMAZON',
  MICHAELS: 'MICHAELS',
});
export const MarketplacePlatformSchema = z.enum([
  MarketplacePlatform.ETSY,
  MarketplacePlatform.AMAZON,
  MarketplacePlatform.MICHAELS,
]);

export const ListingFormat = Object.freeze({
  PHYSICAL: 'PHYSICAL',
  DIGITAL: 'DIGITAL',
});
export const ListingFormatSchema = z.enum([
  ListingFormat.PHYSICAL,
  ListingFormat.DIGITAL,
]);

export const PaymentStatus = Object.freeze({
  PAID: 'PAID',
  PARTIALLY_REFUNDED: 'PARTIALLY_REFUNDED',
  REFUNDED: 'REFUNDED',
  DISPUTED: 'DISPUTED',
});
export const PaymentStatusSchema = z.enum([
  PaymentStatus.PAID,
  PaymentStatus.PARTIALLY_REFUNDED,
  PaymentStatus.REFUNDED,
  PaymentStatus.DISPUTED,
]);

export const FulfillmentStatus = Object.freeze({
  NEW: 'NEW',
  PACKED: 'PACKED',
  SHIPPED: 'SHIPPED',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
});
export const FulfillmentStatusSchema = z.enum([
  FulfillmentStatus.NEW,
  FulfillmentStatus.PACKED,
  FulfillmentStatus.SHIPPED,
  FulfillmentStatus.DELIVERED,
  FulfillmentStatus.CANCELLED,
]);

export const ShippingCarrier = Object.freeze({
  USPS: 'USPS',
  UPS: 'UPS',
  FEDEX: 'FEDEX',
  DHL: 'DHL',
  OTHER: 'OTHER',
});
export const ShippingCarrierSchema = z.enum([
  ShippingCarrier.USPS,
  ShippingCarrier.UPS,
  ShippingCarrier.FEDEX,
  ShippingCarrier.DHL,
  ShippingCarrier.OTHER,
]);

export const ProductBadgeSchema = z.enum(['Best Seller', 'Trending', 'New']);

export const CheckoutIntentStatus = Object.freeze({
  OPEN: 'OPEN',
  CONVERTED: 'CONVERTED',
  EXPIRED: 'EXPIRED',
});
export const CheckoutIntentStatusSchema = z.enum([
  CheckoutIntentStatus.OPEN,
  CheckoutIntentStatus.CONVERTED,
  CheckoutIntentStatus.EXPIRED,
]);

export const FulfillmentEventTypeSchema = z.enum([
  'PAID',
  'PACKED',
  'SHIPPED',
  'DELIVERED',
  'DELAY_NOTICED',
  'REFUNDED',
  'CANCELLED',
  'DISPUTED',
  'OVERSELL_FLAGGED',
]);

export const SupportTicketStatusSchema = z.enum(['OPEN', 'RESOLVED']);

/**
 * Accepts Firestore Timestamp objects (client or Admin SDK), JS Date instances,
 * finite epoch millisecond integers, or valid ISO-8601 datetime strings.
 */
export const FirestoreTimestampSchema = z.custom(
  (val) => {
    if (val instanceof Date) {
      return !Number.isNaN(val.getTime());
    }
    if (typeof val === 'number') {
      return Number.isInteger(val) && val > 0;
    }
    if (typeof val === 'string') {
      return val.length >= 10 && !Number.isNaN(Date.parse(val));
    }
    if (val && typeof val === 'object') {
      if (typeof val.toDate === 'function') {
        const d = val.toDate();
        return d instanceof Date && !Number.isNaN(d.getTime());
      }
      if (typeof val.seconds === 'number' && typeof val.nanoseconds === 'number') {
        return Number.isFinite(val.seconds) && Number.isFinite(val.nanoseconds);
      }
    }
    return false;
  },
  { message: 'Expected a valid Firestore Timestamp, Date, epoch ms, or ISO date string' }
);
