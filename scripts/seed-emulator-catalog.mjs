#!/usr/bin/env node
/**
 * Seeds the local Firebase Firestore Emulator with 8 TDD v2.1 validated Triya Designs SKUs.
 *
 * SAFETY: Strictly refuses to run unless `FIRESTORE_EMULATOR_HOST` is set.
 * Usage:
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node scripts/seed-emulator-catalog.mjs
 */
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { ProductDocSchema } from '../shared/schemas/product.js';
import { SEED_CATALOG_PRODUCTS } from '../shared/data/seedCatalog.js';

const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
if (!emulatorHost) {
  console.error(
    '[seed-emulator-catalog] Refusing to run: FIRESTORE_EMULATOR_HOST is not set. ' +
      'This script is strictly emulator-only.'
  );
  process.exit(1);
}

const projectId = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID || 'demo-triya-designs';

if (getApps().length === 0) {
  initializeApp({ projectId });
}

const db = getFirestore();

async function seed() {
  let seededCount = 0;
  for (const rawProduct of SEED_CATALOG_PRODUCTS) {
    // Strictly validate every SKU against TDD v2.1 ProductDocSchema before writing
    const validated = ProductDocSchema.parse(rawProduct);
    const now = Timestamp.now();

    await db
      .collection('products')
      .doc(validated.sku)
      .set({
        ...validated,
        createdAt: now,
        updatedAt: now,
      });

    seededCount += 1;
    console.log(`[seed-emulator-catalog] Seeded products/${validated.sku} (${validated.title})`);
  }

  console.log(
    `[seed-emulator-catalog] Done: ${seededCount}/${SEED_CATALOG_PRODUCTS.length} products seeded to ${emulatorHost} (project: ${projectId}).`
  );
}

seed().catch((err) => {
  console.error('[seed-emulator-catalog] Failed:', err);
  process.exit(1);
});
