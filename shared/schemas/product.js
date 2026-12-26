import { z } from 'zod';
import {
  FirestoreTimestampSchema,
  ListingFormatSchema,
  MarketplacePlatformSchema,
  ProductBadgeSchema,
} from './enums.js';

const HttpUrlSchema = z
  .string()
  .url()
  .refine((u) => u.startsWith('https://') || u.startsWith('http://'), {
    message: 'URL must use http(s) protocol',
  });

const MediaUrlSchema = z
  .string()
  .min(1)
  .refine(
    (u) => u.startsWith('https://') || u.startsWith('http://') || u.startsWith('/'),
    { message: 'Media URL must be an http(s) URL or root-relative path' }
  );

const HexColorSchema = z
  .string()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Expected hex color (e.g. #D4AF37)');

export const VariantFulfillmentInStockSchema = z
  .object({
    mode: z.literal('IN_STOCK'),
    stockCount: z.number().int().nonnegative(),
    lowStockThreshold: z.number().int().nonnegative(),
    leadTimeText: z.string().trim().min(1).max(120),
  })
  .strict();

export const VariantFulfillmentMadeToOrderSchema = z
  .object({
    mode: z.literal('MADE_TO_ORDER'),
    leadTimeText: z.string().trim().min(1).max(120),
  })
  .strict();

/**
 * Discriminated union preventing impossible states such as MADE_TO_ORDER with stockCount.
 */
export const VariantFulfillmentSchema = z.discriminatedUnion('mode', [
  VariantFulfillmentInStockSchema,
  VariantFulfillmentMadeToOrderSchema,
]);

export const UnitQuantitySchema = z
  .object({
    count: z.number().positive(),
    unit: z.string().trim().min(1).max(40),
  })
  .strict();

export const ProductVariantSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    label: z.string().trim().min(1).max(120),
    optionValues: z.record(z.string(), z.string()),
    unitQuantity: UnitQuantitySchema.optional(),
    priceCents: z.number().int().positive(),
    weightGrams: z.number().int().positive().optional(),
    mediaId: z.string().trim().min(1).max(80).optional(),
    swatchColor: HexColorSchema.optional(),
    active: z.boolean(),
    fulfillment: VariantFulfillmentSchema,
  })
  .strict();

export const PersonalizationConfigSchema = z
  .object({
    prompt: z.string().trim().min(1).max(240),
    maxLengthChars: z.number().int().min(1).max(500).default(140),
    required: z.boolean(),
  })
  .strict();

export const DirectCheckoutConfigSchema = z
  .object({
    optionNames: z.array(z.string().trim().min(1).max(60)),
    variants: z.array(ProductVariantSchema).min(1),
    personalization: PersonalizationConfigSchema.optional(),
  })
  .strict()
  .superRefine((config, ctx) => {
    const seenIds = new Set();
    config.variants.forEach((variant, idx) => {
      if (seenIds.has(variant.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['variants', idx, 'id'],
          message: `Duplicate variant id "${variant.id}"`,
        });
      }
      seenIds.add(variant.id);

      for (const optionName of config.optionNames) {
        if (typeof variant.optionValues[optionName] !== 'string' || !variant.optionValues[optionName].trim()) {
          ctx.addIssue({
            code: 'custom',
            path: ['variants', idx, 'optionValues', optionName],
            message: `Variant "${variant.id}" is missing option value for "${optionName}"`,
          });
        }
      }
    });
  });

export const ExternalListingSchema = z
  .object({
    platform: MarketplacePlatformSchema,
    listingId: z.string().trim().min(1).max(120).optional(),
    url: HttpUrlSchema,
    format: ListingFormatSchema,
    label: z.string().trim().min(1).max(160).optional(),
  })
  .strict();

export const ProductMediaSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    url: MediaUrlSchema,
    alt: z.string().trim().min(1).max(240),
    isPrimary: z.boolean().optional(),
  })
  .strict();

export const ProductSpecificationsSchema = z
  .object({
    netWeight: z.string().trim().min(1).max(120).optional(),
    dimensions: z.string().trim().min(1).max(120).optional(),
    materialsOrIngredients: z.string().trim().min(1).max(1000).optional(),
  })
  .strict();

export const ProductComplianceSchema = z
  .object({
    stripeTaxCode: z.string().trim().min(1).max(64).default('txcd_99999999'),
    isFinalSale: z.boolean(),
    safetyWarnings: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

export const ProductMerchandisingSchema = z
  .object({
    sortScore: z.number().finite().optional(),
    featuredRank: z.number().int().positive().optional(),
  })
  .strict();

/**
 * Authoritative Firestore `products/{sku}` schema (TDD v2.1 §2.1).
 */
export const ProductDocSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .min(2)
      .max(64)
      .regex(/^[A-Z0-9-]+$/, 'SKU must use uppercase letters, digits, and hyphens'),
    title: z.string().trim().min(1).max(200),
    subtitle: z.string().trim().min(1).max(500),
    active: z.boolean(),
    badge: ProductBadgeSchema.nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(40)),
    media: z.array(ProductMediaSchema).min(1),
    directCheckout: DirectCheckoutConfigSchema.optional(),
    displayPriceCents: z.number().int().positive().optional(),
    externalListings: z.array(ExternalListingSchema),
    specifications: ProductSpecificationsSchema.optional(),
    compliance: ProductComplianceSchema,
    merchandising: ProductMerchandisingSchema.optional(),
    createdAt: FirestoreTimestampSchema,
    updatedAt: FirestoreTimestampSchema,
  })
  .strict()
  .superRefine((doc, ctx) => {
    const mediaIds = new Set();
    doc.media.forEach((m, idx) => {
      if (mediaIds.has(m.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['media', idx, 'id'],
          message: `Duplicate media id "${m.id}"`,
        });
      }
      mediaIds.add(m.id);
    });

    if (doc.directCheckout) {
      doc.directCheckout.variants.forEach((variant, idx) => {
        if (variant.mediaId && !mediaIds.has(variant.mediaId)) {
          ctx.addIssue({
            code: 'custom',
            path: ['directCheckout', 'variants', idx, 'mediaId'],
            message: `Variant "${variant.id}" references unknown mediaId "${variant.mediaId}"`,
          });
        }
      });
    }
  });
