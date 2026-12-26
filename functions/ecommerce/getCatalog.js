import { ProductDocSchema } from '../shared/schemas/product.js';

export const CATALOG_CACHE_CONTROL =
  'public, max-age=300, s-maxage=600, stale-while-revalidate=60';

function normalizeTimestamp(val) {
  if (!val) return val;
  if (typeof val?.toDate === 'function') {
    return val.toDate().toISOString();
  }
  if (typeof val?._seconds === 'number') {
    return new Date(val._seconds * 1000).toISOString();
  }
  if (typeof val?.seconds === 'number') {
    return new Date(val.seconds * 1000).toISOString();
  }
  return val;
}

function serializeProductDoc(raw) {
  return {
    ...raw,
    createdAt: normalizeTimestamp(raw.createdAt),
    updatedAt: normalizeTimestamp(raw.updatedAt),
  };
}

/**
 * Sort active products by `merchandising.featuredRank` ascending (ranked items first),
 * then `merchandising.sortScore` descending, then `title` ascending.
 */
export function sortCatalogProducts(products) {
  return [...products].sort((a, b) => {
    const rankA = a.merchandising?.featuredRank;
    const rankB = b.merchandising?.featuredRank;
    const hasRankA = typeof rankA === 'number' && Number.isFinite(rankA);
    const hasRankB = typeof rankB === 'number' && Number.isFinite(rankB);

    if (hasRankA && hasRankB && rankA !== rankB) {
      return rankA - rankB;
    }
    if (hasRankA !== hasRankB) {
      return hasRankA ? -1 : 1;
    }

    const scoreA = a.merchandising?.sortScore ?? 0;
    const scoreB = b.merchandising?.sortScore ?? 0;
    if (scoreA !== scoreB) {
      return scoreB - scoreA;
    }

    return String(a.title || '').localeCompare(String(b.title || ''));
  });
}

/**
 * Pure, dependency-injected `getCatalog` handler.
 * Queries active `products/` from Firestore, validates against `ProductDocSchema`,
 * sorts by `featuredRank` / `sortScore`, and returns CDN-cacheable JSON.
 */
export async function handleGetCatalog({ db }) {
  const snapshot = await db
    .collection('products')
    .where('active', '==', true)
    .limit(200)
    .get();

  const validProducts = [];
  for (const docSnap of snapshot.docs) {
    const serialized = serializeProductDoc({ sku: docSnap.id, ...docSnap.data() });
    const parsed = ProductDocSchema.safeParse(serialized);
    if (parsed.success && parsed.data.active) {
      validProducts.push(parsed.data);
    } else if (!parsed.success) {
      console.warn(
        JSON.stringify({
          severity: 'WARNING',
          event: 'catalog_product_schema_invalid',
          sku: docSnap.id,
          issues: parsed.error.issues,
        })
      );
    }
  }

  const sorted = sortCatalogProducts(validProducts);

  return {
    statusCode: 200,
    headers: {
      'Cache-Control': CATALOG_CACHE_CONTROL,
    },
    body: {
      products: sorted,
      count: sorted.length,
    },
  };
}
