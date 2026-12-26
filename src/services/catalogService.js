import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { ProductDocSchema } from '../../shared/schemas/product.js';
import { ListingFormat } from '../../shared/schemas/enums.js';
import { SEED_CATALOG_PRODUCTS } from '../../shared/data/seedCatalog.js';
import { isLiveBackendEnabled } from './ecommerceApi';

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
        mediaId: v.mediaId || null,
        imageUrl: v.mediaId ? mediaById.get(v.mediaId)?.url : primaryMedia?.url,
        unitQuantity: v.unitQuantity,
        fulfillment: v.fulfillment,
      }));

  const images = (doc.media || []).map((m) => ({
    id: m.id,
    url: m.url,
    alt: m.alt,
    isPrimary: Boolean(m.isPrimary),
  }));

  const directCheckoutEnabled = Boolean(doc.directCheckout && activeVariants.length > 0);
  const displayPriceCents =
    typeof doc.displayPriceCents === 'number' && doc.displayPriceCents > 0
      ? doc.displayPriceCents
      : null;
  const isDigitalOnly = !directCheckoutEnabled && Boolean(digitalCompanionListing);

  return {
    sku: doc.sku,
    productId: doc.sku.toLowerCase(),
    title: doc.title,
    subtitle: doc.subtitle,
    imageUrl: primaryMedia?.url || '',
    images,
    badge: doc.badge || (digitalCompanionListing && !doc.directCheckout ? 'Digital Download' : null),
    tags: doc.tags,
    priceCents: directCheckoutEnabled ? minPriceCents : displayPriceCents || 0,
    displayPriceCents,
    isDigitalOnly,
    directCheckoutEnabled,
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

export function getCatalogApiUrl(env = import.meta.env) {
  const useEmulators = env?.VITE_USE_EMULATORS === 'true';
  const baseUrl = (env?.VITE_FUNCTIONS_BASE_URL || '').trim();
  if (useEmulators && baseUrl) {
    return `${baseUrl.replace(/\/$/, '')}/getCatalog`;
  }
  return '/api/catalog';
}

/**
 * Fetch active products from CDN-cached `/api/catalog` when live backend is enabled,
 * falling back cleanly to Firestore `products` collection and then validated local catalog.
 */
export async function fetchActiveCatalog({
  firestoreDb = db,
  useLiveApi = isLiveBackendEnabled(),
  fetchImpl = typeof fetch === 'function' ? fetch : null,
} = {}) {
  if (useLiveApi && fetchImpl) {
    try {
      const res = await fetchImpl(getCatalogApiUrl(), {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const data = await res.json();
        const rawList = Array.isArray(data?.products) ? data.products : [];
        const validated = validateCatalogProducts(rawList);
        if (validated.length > 0) {
          return {
            source: 'api_catalog',
            products: validated,
          };
        }
      }
    } catch (error) {
      console.warn(
        '[catalogService] /api/catalog fetch failed, falling back:',
        error?.message || error
      );
    }
  }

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
