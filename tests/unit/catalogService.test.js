import { describe, expect, it } from 'vitest';
import { ListingFormat } from '../../shared/schemas/enums.js';
import { ProductDocSchema } from '../../shared/schemas/product.js';
import { SEED_CATALOG_PRODUCTS } from '../../shared/data/seedCatalog.js';
import {
  adaptProductDocForStorefront,
  fetchActiveCatalog,
  getFallbackCatalogProducts,
  validateCatalogProducts,
} from '../../src/services/catalogService.js';

describe('SEED_CATALOG_PRODUCTS & catalogService', () => {
  it('validates all 8 seed SKUs strictly against TDD v2.1 ProductDocSchema', () => {
    expect(SEED_CATALOG_PRODUCTS).toHaveLength(8);
    for (const raw of SEED_CATALOG_PRODUCTS) {
      expect(() => ProductDocSchema.parse(raw)).not.toThrow();
    }
  });

  it('covers all required Milestone 1 SKU archetypes', () => {
    const validated = getFallbackCatalogProducts();

    // Direct checkout + externalListings
    const directAndExternal = validated.filter(
      (p) => p.directCheckout && p.externalListings.length > 0
    );
    expect(directAndExternal.length).toBeGreaterThanOrEqual(6);

    // Marketplace-only digital SKU
    const digitalOnly = validated.find(
      (p) =>
        !p.directCheckout &&
        p.externalListings.some((l) => l.format === ListingFormat.DIGITAL)
    );
    expect(digitalOnly?.sku).toBe('TR-DIGI-DESI');

    // Hybrid physical + DIGITAL companion listing
    const hybridDigital = validated.find(
      (p) =>
        Boolean(p.directCheckout) &&
        p.externalListings.some((l) => l.format === ListingFormat.DIGITAL)
    );
    expect(hybridDigital?.sku).toBe('TR-CONF-NAME');

    // Multi-option variants with linked mediaId photos (different mediaIds)
    const ringProduct = validated.find((p) => p.sku === 'TR-CONF-RING');
    const uniqueMediaIds = new Set(
      ringProduct.directCheckout.variants.map((v) => v.mediaId)
    );
    expect(uniqueMediaIds.size).toBeGreaterThanOrEqual(2);

    // IN_STOCK low-stock vs MADE_TO_ORDER
    const hasLowStock = validated.some((p) =>
      p.directCheckout?.variants.some(
        (v) =>
          v.fulfillment.mode === 'IN_STOCK' &&
          v.fulfillment.stockCount <= v.fulfillment.lowStockThreshold
      )
    );
    const hasMadeToOrder = validated.some((p) =>
      p.directCheckout?.variants.some((v) => v.fulfillment.mode === 'MADE_TO_ORDER')
    );
    expect(hasLowStock).toBe(true);
    expect(hasMadeToOrder).toBe(true);

    // Structured unitQuantity
    const hasUnitQty = validated.some((p) =>
      p.directCheckout?.variants.some((v) => Boolean(v.unitQuantity))
    );
    expect(hasUnitQty).toBe(true);
  });

  it('skips malformed products cleanly during validation', () => {
    const valid = validateCatalogProducts([
      SEED_CATALOG_PRODUCTS[0],
      { sku: 'BAD', title: 'Missing required fields' },
    ]);
    expect(valid).toHaveLength(1);
    expect(valid[0].sku).toBe('TR-CONF-NAME');
  });

  it('adapts v2.1 ProductDoc to storefront view model with linked variant photos and digital companion', () => {
    const ringDoc = ProductDocSchema.parse(
      SEED_CATALOG_PRODUCTS.find((p) => p.sku === 'TR-CONF-RING')
    );
    const ringUi = adaptProductDocForStorefront(ringDoc);
    expect(ringUi.inventoryType).toBe('low_stock');
    expect(ringUi.stockCount).toBe(3);
    expect(ringUi.variants[0].imageUrl).not.toBe(ringUi.variants[1].imageUrl);
    expect(ringUi.personalizationRequired).toBe(false);

    const nameDoc = ProductDocSchema.parse(
      SEED_CATALOG_PRODUCTS.find((p) => p.sku === 'TR-CONF-NAME')
    );
    const nameUi = adaptProductDocForStorefront(nameDoc);
    expect(nameUi.digitalCompanionListing?.format).toBe(ListingFormat.DIGITAL);
    expect(nameUi.allowPersonalization).toBe(true);
    expect(nameUi.personalizationRequired).toBe(true);
    expect(nameUi.personalizationMaxLength).toBe(140);

    const ageDoc = ProductDocSchema.parse(
      SEED_CATALOG_PRODUCTS.find((p) => p.sku === 'TR-CONF-AGE')
    );
    const ageUi = adaptProductDocForStorefront(ageDoc);
    expect(ageUi.allowPersonalization).toBe(true);
    expect(ageUi.personalizationRequired).toBe(true);
    expect(ageUi.personalizationMaxLength).toBe(140);
  });

  it('falls back cleanly to validated local catalog when Firestore db is null', async () => {
    const result = await fetchActiveCatalog({ firestoreDb: null });
    expect(result.source).toBe('fallback');
    expect(result.products).toHaveLength(8);
  });
});
