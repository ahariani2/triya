import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Currency, CheckoutIntentStatus } from '../shared/schemas/enums.js';
import { ProductDocSchema } from '../shared/schemas/product.js';
import { CheckoutIntentSchema } from '../shared/schemas/order.js';
import {
  calculateShippingCents,
  calculateSubtotalCents,
} from '../shared/utils/money.js';
import { defaultLogger, deriveErrorCode, logLifecycle } from './logger.js';

export const SHIPPING_TAX_CODE = 'txcd_92010001';
export const CHECKOUT_INTENT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const STRIPE_SESSION_EXPIRY_SECONDS = 30 * 60; // 30 minutes
export const DEFAULT_POLICY_VERSION = '2026-11-v1';

export const CreateCheckoutRequestSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            sku: z.string().trim().min(2).max(64),
            variantId: z.string().trim().min(1).max(80),
            quantity: z.number().int().min(1).max(20),
            personalizationNote: z.string().trim().max(500).optional(),
          })
          .strict()
      )
      .min(1)
      .max(25),
    gift: z
      .object({
        message: z.string().trim().max(500).optional(),
      })
      .strict()
      .optional(),
    policyVersion: z.string().trim().min(1).max(40).default(DEFAULT_POLICY_VERSION),
  })
  .strict();

function makeHttpError(statusCode, message, details = undefined) {
  const err = new Error(message);
  err.statusCode = statusCode;
  if (details) err.details = details;
  return err;
}

const PREVIEW_CHANNEL_HOST_REGEX = /^triya-designs--[a-z0-9-]+\.web\.app$/i;

/**
 * Validate redirect `origin` against an explicit allowlist to prevent open redirects:
 * - https://triyadesigns.com
 * - https://triya-designs.web.app
 * - https://triya-designs--*.web.app
 * - http://localhost:*
 * - http://127.0.0.1:*
 */
export function isAllowedCheckoutOrigin(origin) {
  if (typeof origin !== 'string' || !origin.trim()) return false;
  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  if (parsed.username || parsed.password) return false;
  if (parsed.pathname !== '/' || parsed.search || parsed.hash) return false;
  if (parsed.origin !== origin) return false;

  if (parsed.protocol === 'https:') {
    if (parsed.port) return false;
    return (
      parsed.hostname === 'triyadesigns.com' ||
      parsed.hostname === 'triya-designs.web.app' ||
      PREVIEW_CHANNEL_HOST_REGEX.test(parsed.hostname)
    );
  }

  if (parsed.protocol === 'http:') {
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  }

  return false;
}

/**
 * Pure, dependency-injected `createCheckoutSession` handler (TDD v2.1 §4).
 * Validates payload & origin, verifies authoritative Firestore product/variant price & stock,
 * persists a 7-day TTL `checkout_intents/{intentId}` doc BEFORE creating the Stripe Session,
 * and updates `stripeSessionId` after Stripe returns.
 */
export async function handleCreateCheckoutSession({
  body,
  db,
  stripe,
  origin = 'https://triyadesigns.com',
  logger = defaultLogger,
  nowMs = Date.now(),
}) {
  const startMs = Date.now();
  const primarySku = Array.isArray(body?.items) && typeof body.items[0]?.sku === 'string'
    ? body.items[0].sku.trim()
    : undefined;

  try {
    if (!isAllowedCheckoutOrigin(origin)) {
      throw makeHttpError(400, `Disallowed checkout origin: ${String(origin)}`);
    }

    const parsedReq = CreateCheckoutRequestSchema.safeParse(body);
    if (!parsedReq.success) {
      throw makeHttpError(400, 'Invalid checkout payload', parsedReq.error.issues);
    }

    const { items: requestedItems, gift, policyVersion } = parsedReq.data;

  // Aggregate requested quantities per (sku, variantId) to guard against split-line oversell
  const requestedQtyByVariant = new Map();
  const productCache = new Map();

  for (const reqItem of requestedItems) {
    if (!productCache.has(reqItem.sku)) {
      const snap = await db.collection('products').doc(reqItem.sku).get();
      if (!snap.exists) {
        throw makeHttpError(404, `Product not found: ${reqItem.sku}`);
      }
      const parsedProduct = ProductDocSchema.safeParse({ sku: snap.id, ...snap.data() });
      if (!parsedProduct.success) {
        throw makeHttpError(500, `Catalog product "${reqItem.sku}" failed schema validation`);
      }
      productCache.set(reqItem.sku, parsedProduct.data);
    }

    const key = `${reqItem.sku}::${reqItem.variantId}`;
    requestedQtyByVariant.set(key, (requestedQtyByVariant.get(key) || 0) + reqItem.quantity);
  }

  const snapshotItems = [];
  const stripeLineItems = [];

  for (const reqItem of requestedItems) {
    const product = productCache.get(reqItem.sku);

    if (!product.active) {
      throw makeHttpError(400, `Product "${product.sku}" is not active`);
    }
    if (!product.directCheckout) {
      throw makeHttpError(400, `Product "${product.sku}" is not available for direct checkout`);
    }

    const variant = product.directCheckout.variants.find((v) => v.id === reqItem.variantId);
    if (!variant || !variant.active) {
      throw makeHttpError(
        400,
        `Variant "${reqItem.variantId}" on "${product.sku}" is unavailable`
      );
    }
    if (!Number.isInteger(variant.priceCents) || variant.priceCents <= 0) {
      throw makeHttpError(400, `Invalid price for "${product.sku}/${variant.id}"`);
    }

    if (variant.fulfillment.mode === 'IN_STOCK') {
      const totalRequestedForVariant = requestedQtyByVariant.get(
        `${reqItem.sku}::${reqItem.variantId}`
      );
      if (totalRequestedForVariant > variant.fulfillment.stockCount) {
        throw makeHttpError(
          409,
          `Insufficient stock for "${product.title}" (${variant.label}): requested ${totalRequestedForVariant}, available ${variant.fulfillment.stockCount}`
        );
      }
    }

    const personalizationCfg = product.directCheckout.personalization;
    const cleanedNote = (reqItem.personalizationNote || '').trim();
    if (cleanedNote && !personalizationCfg) {
      throw makeHttpError(400, `Product "${product.sku}" does not accept personalization notes`);
    }
    if (personalizationCfg) {
      if (personalizationCfg.required && !cleanedNote) {
        throw makeHttpError(400, `Personalization note is required for "${product.title}"`);
      }
      if (cleanedNote.length > personalizationCfg.maxLengthChars) {
        throw makeHttpError(
          400,
          `Personalization note exceeds ${personalizationCfg.maxLengthChars} characters`
        );
      }
    }

    const primaryMedia = product.media.find((m) => m.isPrimary) || product.media[0];
    const variantMedia = variant.mediaId
      ? product.media.find((m) => m.id === variant.mediaId)
      : null;
    const imageUrl = variantMedia?.url || primaryMedia.url;
    const lineTotalCents = variant.priceCents * reqItem.quantity;

    snapshotItems.push({
      sku: product.sku,
      title: product.title,
      imageUrl,
      variantId: variant.id,
      variantLabel: variant.label,
      ...(cleanedNote ? { personalizationNote: cleanedNote } : {}),
      quantity: reqItem.quantity,
      unitPriceCents: variant.priceCents,
      lineTotalCents,
      isFinalSale: product.compliance.isFinalSale,
    });

    stripeLineItems.push({
      quantity: reqItem.quantity,
      price_data: {
        currency: 'usd',
        unit_amount: variant.priceCents,
        tax_behavior: 'exclusive',
        product_data: {
          name: `${product.title} — ${variant.label}`,
          images: imageUrl.startsWith('https://') ? [imageUrl] : [],
          tax_code: product.compliance.stripeTaxCode,
          metadata: {
            sku: product.sku,
            variantId: variant.id,
          },
        },
      },
    });
  }

  const subtotalCents = calculateSubtotalCents(snapshotItems);
  const shippingCents = calculateShippingCents(subtotalCents);
  const intentId = `int_${randomUUID().replace(/-/g, '')}`;
  const expiresAtEpochSec = Math.floor(nowMs / 1000) + STRIPE_SESSION_EXPIRY_SECONDS;
  const createdAt = new Date(nowMs);
  const expiresAt = new Date(nowMs + CHECKOUT_INTENT_TTL_MS);

  const intentDoc = CheckoutIntentSchema.parse({
    intentId,
    status: CheckoutIntentStatus.OPEN,
    currency: Currency.USD,
    subtotalCents,
    shippingCents,
    items: snapshotItems,
    ...(gift ? { gift } : {}),
    policyVersion,
    createdAt,
    expiresAt,
  });

  // Persist intent BEFORE calling Stripe so a Firestore write failure never orphans a live Stripe session
  const intentRef = db.collection('checkout_intents').doc(intentId);
  await intentRef.set(intentDoc);

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    line_items: stripeLineItems,
    shipping_address_collection: {
      allowed_countries: ['US'],
    },
    shipping_options: [
      {
        shipping_rate_data: {
          type: 'fixed_amount',
          fixed_amount: {
            amount: shippingCents,
            currency: 'usd',
          },
          display_name: shippingCents === 0 ? 'Free US Standard Shipping' : 'US Standard Shipping',
          tax_code: SHIPPING_TAX_CODE,
          tax_behavior: 'exclusive',
        },
      },
    ],
    automatic_tax: { enabled: true },
    consent_collection: { terms_of_service: 'required' },
    allow_promotion_codes: true,
    expires_at: expiresAtEpochSec,
    metadata: {
      intentId,
      policyVersion,
    },
    success_url: `${origin}/order/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/browse?checkout=cancelled`,
  });

  await intentRef.update({ stripeSessionId: session.id });

  logLifecycle(logger, {
    fn: 'createCheckoutSession',
    outcome: 'ok',
    durationMs: Date.now() - startMs,
    ...(primarySku ? { sku: primarySku } : {}),
    intentId,
    itemCount: snapshotItems.length,
    subtotalCents,
  });

  return {
    intentId,
    stripeSessionId: session.id,
    checkoutUrl: session.url,
  };
  } catch (err) {
    const statusCode = err?.statusCode;
    const outcome = statusCode && statusCode < 500 ? 'rejected' : 'error';
    logLifecycle(logger, {
      fn: 'createCheckoutSession',
      outcome,
      durationMs: Date.now() - startMs,
      ...(primarySku ? { sku: primarySku } : {}),
      errorCode: deriveErrorCode(err),
    });
    throw err;
  }
}
