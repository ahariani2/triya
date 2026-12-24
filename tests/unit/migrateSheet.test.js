import { describe, expect, it, vi } from 'vitest';
import {
  runMigrationDryRun,
  runMigrationWrite,
} from '../../scripts/migrate-sheet-to-firestore.mjs';

const SAMPLE_CSV = [
  'sku,title,subtitle,imageUrl,priceUsd,directCheckoutEnabled,fulfillmentMode,stockCount,tags,etsyUrl,format,isFinalSale',
  'TR-CONF-TEST,Custom Glitter Confetti,"Hand-cut confetti, party ready",https://i.etsystatic.com/sample.jpg,14.50,true,MADE_TO_ORDER,0,"Confetti, Personalized",https://triyadesigns.etsy.com/listing/123,PHYSICAL,true',
  'TR-OIL-ROSE,Botanical Rose Face Oil,Moisturizing face oil blend,https://i.etsystatic.com/oil.jpg,24.00,true,IN_STOCK,10,"Oils, Skincare",https://triyadesigns.etsy.com/listing/456,PHYSICAL,false',
  'bad sku,Missing Image,,not-a-url,-5,true,MADE_TO_ORDER,0,Confetti,,PHYSICAL,false',
].join('\n');

const VALID_ONLY_CSV = [
  'sku,title,subtitle,imageUrl,priceUsd,directCheckoutEnabled,fulfillmentMode,stockCount,tags,etsyUrl,format,isFinalSale',
  'TR-CONF-TEST,Custom Glitter Confetti,"Hand-cut confetti, party ready",https://i.etsystatic.com/sample.jpg,14.50,true,MADE_TO_ORDER,0,"Confetti, Personalized",https://triyadesigns.etsy.com/listing/123,PHYSICAL,true',
].join('\n');

describe('scripts/migrate-sheet-to-firestore.mjs', () => {
  it('validates good rows against ProductDocSchema, flags invalid rows, and warns on topical oils', () => {
    const report = runMigrationDryRun(SAMPLE_CSV);
    expect(report.totalRows).toBe(3);
    expect(report.valid).toHaveLength(2);
    expect(report.invalid).toHaveLength(1);
    expect(report.valid[0].product.directCheckout.variants[0].priceCents).toBe(1450);
    expect(report.warnings).toHaveLength(1);
    expect(report.warnings[0].sku).toBe('TR-OIL-ROSE');
    expect(report.warnings[0].warning).toContain('MoCRA');
  });

  it('aborts --write without writing when any row is invalid', async () => {
    const setSpy = vi.fn();
    const db = { collection: () => ({ doc: () => ({ set: setSpy }) }) };
    const FakeTimestamp = { fromDate: vi.fn((d) => ({ _ts: true, toDate: () => d })) };

    const result = await runMigrationWrite(SAMPLE_CSV, { db, Timestamp: FakeTimestamp });
    expect(result.aborted).toBe(true);
    expect(result.writtenCount).toBe(0);
    expect(setSpy).not.toHaveBeenCalled();
  });

  it('writes valid rows in --write mode with Firestore Timestamp conversion', async () => {
    const written = new Map();
    const db = {
      collection: () => ({
        doc: (id) => ({
          set: vi.fn(async (data, opts) => {
            written.set(id, { data, opts });
          }),
        }),
      }),
    };
    const FakeTimestamp = {
      fromDate: vi.fn((d) => ({ _isFirestoreTimestamp: true, toDate: () => d })),
    };

    const result = await runMigrationWrite(VALID_ONLY_CSV, { db, Timestamp: FakeTimestamp });
    expect(result.aborted).toBe(false);
    expect(result.writtenCount).toBe(1);
    const saved = written.get('TR-CONF-TEST');
    expect(saved.opts).toEqual({ merge: true });
    expect(saved.data.createdAt._isFirestoreTimestamp).toBe(true);
    expect(saved.data.updatedAt._isFirestoreTimestamp).toBe(true);
    expect(FakeTimestamp.fromDate).toHaveBeenCalledTimes(2);
  });
});
