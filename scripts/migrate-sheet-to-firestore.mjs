#!/usr/bin/env node
/**
 * Milestone 5A Google Sheet CSV -> Firestore `products/{sku}` Migration Utility.
 *
 * SAFETY: Runs in `--dry-run` mode by default. Refuses to write to production unless
 * `--write` is explicitly passed (or `FIRESTORE_EMULATOR_HOST` is set).
 *
 * Usage:
 *   node scripts/migrate-sheet-to-firestore.mjs --csv path/to/catalog.csv --dry-run
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ListingFormat, MarketplacePlatform } from '../shared/schemas/enums.js';
import { ProductDocSchema } from '../shared/schemas/product.js';

const TOPICAL_OIL_KEYWORDS = /\b(oil|serum|balm|lotion|moisturiz|topical|skin|face)\b/i;

/**
 * Minimal RFC-4180 CSV parser supporting quoted fields and escaped quotes.
 */
export function parseCsv(csvText) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i += 1;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) {
      rows.push(row);
    }
  }

  if (rows.length < 2) return [];
  const headers = rows[0];
  return rows.slice(1).map((values) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = values[idx] ?? '';
    });
    return obj;
  });
}

/**
 * Convert a single Google Sheet row object into a strictly validated TDD v2.1 `ProductDoc`.
 */
export function convertSheetRowToProductDoc(row, nowIso = new Date().toISOString()) {
  const sku = String(row.sku || '').trim().toUpperCase();
  const title = String(row.title || '').trim();
  const subtitle = String(row.subtitle || '').trim();
  const imageUrl = String(row.imageUrl || '').trim();
  const priceDollars = Number.parseFloat(row.priceUsd || row.price || '0');
  const priceCents = Number.isFinite(priceDollars) ? Math.round(priceDollars * 100) : 0;
  const directEnabled = String(row.directCheckoutEnabled || '').toLowerCase() === 'true';
  const tags = String(row.tags || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const externalListings = [];
  if (row.etsyUrl) {
    externalListings.push({
      platform: MarketplacePlatform.ETSY,
      url: String(row.etsyUrl).trim(),
      format:
        String(row.format || '').toUpperCase() === 'DIGITAL'
          ? ListingFormat.DIGITAL
          : ListingFormat.PHYSICAL,
    });
  }
  if (row.amazonUrl) {
    externalListings.push({
      platform: MarketplacePlatform.AMAZON,
      url: String(row.amazonUrl).trim(),
      format: ListingFormat.PHYSICAL,
    });
  }

  const warnings = [];
  if (TOPICAL_OIL_KEYWORDS.test(`${title} ${subtitle} ${tags.join(' ')}`)) {
    warnings.push(
      'Topical/oil keyword detected — verify MoCRA cosmetic labeling & Product Liability insurance before enabling directCheckout (see legal_considerations_and_plan.md §2).'
    );
  }

  const mode = String(row.fulfillmentMode || 'MADE_TO_ORDER').toUpperCase();
  const stockCount = Number.parseInt(row.stockCount || '0', 10);
  const lowStockThreshold = Number.parseInt(row.lowStockThreshold || '5', 10);
  const leadTimeText = String(row.leadTimeText || 'Ships in 2–4 business days').trim();

  const candidate = {
    sku,
    title,
    subtitle,
    active: String(row.active ?? 'true').toLowerCase() !== 'false',
    ...(row.badge ? { badge: String(row.badge).trim() } : {}),
    tags,
    media: [
      {
        id: 'm-primary',
        url: imageUrl,
        alt: title || sku,
        isPrimary: true,
      },
    ],
    ...(directEnabled
      ? {
          directCheckout: {
            optionNames: [],
            variants: [
              {
                id: 'default',
                label: String(row.defaultVariantLabel || 'Standard').trim(),
                optionValues: {},
                priceCents,
                mediaId: 'm-primary',
                active: true,
                fulfillment:
                  mode === 'IN_STOCK'
                    ? {
                        mode: 'IN_STOCK',
                        stockCount: Number.isNaN(stockCount) ? 0 : stockCount,
                        lowStockThreshold: Number.isNaN(lowStockThreshold) ? 5 : lowStockThreshold,
                        leadTimeText,
                      }
                    : {
                        mode: 'MADE_TO_ORDER',
                        leadTimeText,
                      },
              },
            ],
          },
        }
      : {}),
    externalListings,
    compliance: {
      stripeTaxCode: String(row.stripeTaxCode || 'txcd_99999999').trim(),
      isFinalSale: String(row.isFinalSale || '').toLowerCase() === 'true',
    },
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const parsed = ProductDocSchema.safeParse(candidate);
  return {
    sku,
    ok: parsed.success,
    product: parsed.success ? parsed.data : null,
    errors: parsed.success ? [] : parsed.error.issues,
    warnings,
  };
}

export function runMigrationDryRun(csvText) {
  const rows = parseCsv(csvText);
  const results = rows.map((row) => convertSheetRowToProductDoc(row));
  return {
    totalRows: rows.length,
    valid: results.filter((r) => r.ok),
    invalid: results.filter((r) => !r.ok),
    warnings: results.flatMap((r) => r.warnings.map((w) => ({ sku: r.sku, warning: w }))),
  };
}

// CLI entrypoint
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const csvIdx = args.indexOf('--csv');
  const csvPath = csvIdx >= 0 ? args[csvIdx + 1] : null;
  if (!csvPath) {
    console.error('Usage: node scripts/migrate-sheet-to-firestore.mjs --csv <path> [--dry-run]');
    process.exit(1);
  }
  const csvText = readFileSync(csvPath, 'utf8');
  const report = runMigrationDryRun(csvText);
  console.log(
    `[migrate-sheet] Dry-run summary: ${report.valid.length}/${report.totalRows} valid, ${report.invalid.length} invalid, ${report.warnings.length} warnings.`
  );
  if (report.invalid.length > 0) {
    process.exitCode = 1;
  }
}
