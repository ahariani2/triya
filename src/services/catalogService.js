import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { ProductDocSchema } from '../../shared/schemas/product.js';
import { ListingFormat } from '../../shared/schemas/enums.js';
import { SEED_CATALOG_PRODUCTS } from '../../shared/data/seedCatalog.js';

/**
 * Validate a list of raw product docs through TDD v2.1 `ProductDocSchema`.
 * Invalid documents are skipped with a warning so a single bad record never breaks the storefront.
 */
export function validateCatalogProducts(rawProducts) {
  const valid = [];
  for (const raw of rawProducts || []) {
    const parsed = ProductDocSchema.safeParse(raw);
    if (parsed.success) {
      valid.push(parsed.data);
    } else {
      console.warn(
        `[catalogService] Skipping invalid product "${raw?.sku || 'unknown'}":`,
        parsed.error.issues
      );
    }
  }
  return valid;
}

/**
 * Return locally validated v2.1 fallback products for offline / non-emulator localhost demos.
 */
export function getFallbackCatalogProducts() {
  return validateCatalogProducts(SEED_CATALOG_PRODUCTS).filter((p) => p.active);
}

/**
 * Map a validated TDD v2.1 `ProductDoc` to the storefront view model used by `BrowseHome.jsx`.
 */
export function adaptProductDocForStorefront(doc) {
  const primaryMedia = doc.media.find((m) => m.isPrimary) || doc.media[0];
  const mediaById = new Map(doc.media.map((m) => [m.id, m]));
  const activeVariants = (doc.directCheckout?.variants || []).filter((v) => v.active);

  const minPriceCents =
    activeVariants.length > 0
      ? Math.min(...activeVariants.map((v) => v.priceCents))
      : 0;

  const firstVariant = activeVariants[0] || null;
  let inventoryType = 'marketplace_only';
  let stockCount = null;
  let leadTimeText = null;

  if (doc.directCheckout && firstVariant) {
    leadTimeText = firstVariant.fulfillment.leadTimeText;
    if (firstVariant.fulfillment.mode === 'MADE_TO_ORDER') {
      inventoryType = 'made_to_order';
    } else {
      stockCount = firstVariant.fulfillment.stockCount;
      inventoryType =
        stockCount <= firstVariant.fulfillment.lowStockThreshold
          ? 'low_stock'
          : 'in_stock';
    }
  }

  const marketplaceLinks = {};
  let digitalCompanionListing = null;

  for (const listing of doc.externalListings || []) {
    const key = listing.platform.toLowerCase();
    if (listing.format === ListingFormat.DIGITAL) {
      if (!digitalCompanionListing) {
        digitalCompanionListing = listing;
      }
      if (!doc.directCheckout && !marketplaceLinks[key]) {
        marketplaceLinks[key] = listing.url;
      }
    } else if (!marketplaceLinks[key]) {
      marketplaceLinks[key] = listing.url;
    }
  }

  const isSingleDefaultVariant =
    activeVariants.length === 1 &&
    (doc.directCheckout?.optionNames?.length || 0) === 0 &&
    activeVariants[0].id === 'default';

  const uiVariants = isSingleDefaultVariant
    ? []
    : activeVariants.map((v) => ({
        id: v.id,
        label: v.label,
        priceCents: v.priceCents,
        priceDeltaCents: v.priceCents - minPriceCents,
        swatchColor: v.swatchColor,
        imageUrl: v.mediaId ? mediaById.get(v.mediaId)?.url : primaryMedia?.url,
        unitQuantity: v.unitQuantity,
        fulfillment: v.fulfillment,
      }));

  return {
    sku: doc.sku,
    productId: doc.sku.toLowerCase(),
    title: doc.title,
    subtitle: doc.subtitle,
    imageUrl: primaryMedia?.url || '',
    badge: doc.badge || (digitalCompanionListing && !doc.directCheckout ? 'Digital Download' : null),
    tags: doc.tags,
    priceCents: minPriceCents,
    directCheckoutEnabled: Boolean(doc.directCheckout && activeVariants.length > 0),
    inventoryType,
    stockCount,
    leadTimeText,
    variants: uiVariants,
    allowPersonalization: Boolean(doc.directCheckout?.personalization),
    personalizationRequired: Boolean(doc.directCheckout?.personalization?.required),
    personalizationMaxLength: doc.directCheckout?.personalization?.maxLengthChars || 140,
    personalizationPrompt: doc.directCheckout?.personalization?.prompt || null,
    marketplaceLinks,
    digitalCompanionListing,
    externalListings: doc.externalListings,
    compliance: doc.compliance,
    l52Sales: doc.merchandising?.sortScore || 0,
    raw: doc,
  };
}

/**
 * Fetch active products from Firestore `products` collection validated through `ProductDocSchema`.
 * Falls back cleanly to validated local catalog when Firestore is unconfigured, offline, or empty.
 */
export async function fetchActiveCatalog({ firestoreDb = db } = {}) {
  if (!firestoreDb) {
    return {
      source: 'fallback',
      products: getFallbackCatalogProducts(),
    };
  }

  try {
    const q = query(collection(firestoreDb, 'products'), where('active', '==', true));
    const snapshot = await getDocs(q);
    const docs = snapshot.docs.map((snap) => ({ sku: snap.id, ...snap.data() }));
    const validated = validateCatalogProducts(docs);

    if (validated.length === 0) {
      return {
        source: 'fallback',
        products: getFallbackCatalogProducts(),
      };
    }

    return {
      source: 'firestore',
      products: validated,
    };
  } catch (error) {
    console.warn('[catalogService] Falling back to local catalog:', error?.message || error);
    return {
      source: 'fallback',
      products: getFallbackCatalogProducts(),
    };
  }
}
