import { initializeApp, getApps } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  handleIngestTelemetry,
  MAX_SESSION_STEPS,
  SESSION_TTL_MS,
  TELEMETRY_IP_LIMIT_PER_HOUR,
} from '../../functions/ecommerce/ingestTelemetry.js';
import { createStructuredLogger } from '../../functions/ecommerce/logger.js';

const PROJECT_ID = 'demo-triya-designs';
let db;

async function clearCollections() {
  for (const name of ['telemetry_daily', 'telemetry_sessions', 'rate_limits']) {
    const snap = await db.collection(name).get();
    await Promise.all(snap.docs.map((d) => d.ref.delete()));
  }
}

describe('First-Party Telemetry Pipeline (Firestore Emulator)', () => {
  beforeAll(() => {
    if (getApps().length === 0) {
      initializeApp({ projectId: PROJECT_ID });
    }
    db = getFirestore();
  });

  beforeEach(async () => {
    await clearCollections();
  });

  it('writes structured Cloud Logs, atomically increments daily funnel rollups, and builds compact session journeys with 90-day TTL', async () => {
    const sink = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
    const logger = createStructuredLogger({ sink });
    const nowMs = Date.UTC(2026, 11, 25, 16, 0, 0); // 2026-12-25

    const batch1 = await handleIngestTelemetry({
      body: {
        sessionId: 'sess_funnel_001',
        visitorId: 'vis_anon_001',
        events: [
          { e: 'page_view', ts: nowMs - 5000, path: '/browse' },
          { e: 'product_click', ts: nowMs - 4000, path: '/browse', sku: 'TR-CONF-NAME' },
          { e: 'modal_open', ts: nowMs - 3500, path: '/browse', sku: 'TR-CONF-NAME' },
          {
            e: 'add_to_cart',
            ts: nowMs - 2000,
            path: '/browse',
            sku: 'TR-CONF-NAME',
            variantId: 'gold_100',
            qty: 1,
            valueCents: 2100,
          },
        ],
      },
      clientIp: '198.51.100.10',
      db,
      fieldValue: FieldValue,
      logger,
      nowMs,
    });

    expect(batch1.statusCode).toBe(202);
    expect(batch1.body).toEqual({
      accepted: 4,
      dayKey: '2026-12-25',
      sessionSteps: 4,
      totalSteps: 4,
      truncated: false,
    });

    // Second batch from a second session on the same day
    const batch2 = await handleIngestTelemetry({
      body: {
        sessionId: 'sess_funnel_002',
        visitorId: 'vis_anon_002',
        events: [
          { e: 'page_view', ts: nowMs - 1000, path: '/browse' },
          {
            e: 'etsy_clickout',
            ts: nowMs - 500,
            path: '/browse',
            sku: 'TR-CONF-NAME',
            format: 'DIGITAL',
            platform: 'etsy',
          },
        ],
      },
      clientIp: '198.51.100.11',
      db,
      fieldValue: FieldValue,
      logger,
      nowMs,
    });

    expect(batch2.statusCode).toBe(202);

    // Tier 1: Structured Cloud Logging emitted 1 structured JSON entry per event (6 events total)
    const telemetryLogCalls = sink.info.mock.calls.filter(([msg]) => msg === 'telemetry_event');
    expect(telemetryLogCalls).toHaveLength(6);
    expect(telemetryLogCalls[3][1]).toMatchObject({
      type: 'telemetry_event',
      event: 'add_to_cart',
      sessionId: 'sess_funnel_001',
      sku: 'TR-CONF-NAME',
      path: '/browse',
    });

    // Tier 2: Only 1 daily rollup doc exists for 2026-12-25 with atomic counter increments
    const dailySnap = await db.collection('telemetry_daily').get();
    expect(dailySnap.size).toBe(1);
    const daily = dailySnap.docs[0].data();
    expect(daily.date).toBe('2026-12-25');
    expect(daily.totalEvents).toBe(6);
    expect(daily.events.page_view).toBe(2);
    expect(daily.events.product_click).toBe(1);
    expect(daily.events.modal_open).toBe(1);
    expect(daily.events.add_to_cart).toBe(1);
    expect(daily.events.etsy_clickout).toBe(1);
    expect(daily.skus['TR-CONF-NAME']).toEqual({
      product_click: 1,
      modal_open: 1,
      add_to_cart: 1,
      etsy_clickout: 1,
    });

    // Tier 3: Compact session journey doc with 90-day expiresAt TTL
    const sessionDoc = (await db.collection('telemetry_sessions').doc('sess_funnel_001').get()).data();
    expect(sessionDoc.sessionId).toBe('sess_funnel_001');
    expect(sessionDoc.visitorId).toBe('vis_anon_001');
    expect(sessionDoc.stepCount).toBe(4);
    expect(sessionDoc.truncated).toBe(false);
    expect(sessionDoc.steps).toHaveLength(4);
    expect(sessionDoc.steps[3]).toEqual({
      e: 'add_to_cart',
      sku: 'TR-CONF-NAME',
      path: '/browse',
      ts: nowMs - 2000,
    });
    const expiresMs = sessionDoc.expiresAt.toDate().getTime();
    expect(expiresMs).toBe(nowMs + SESSION_TTL_MS);
  });

  it('caps compact session journeys at 50 steps across multiple batches while still incrementing daily rollups', async () => {
    const sink = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
    const logger = createStructuredLogger({ sink });
    const nowMs = Date.UTC(2026, 11, 25, 18, 0, 0);

    // Send 3 batches of 25 events = 75 events for the same session
    for (let batchIdx = 0; batchIdx < 3; batchIdx += 1) {
      const events = Array.from({ length: 25 }, (_, i) => ({
        e: 'product_impression',
        ts: nowMs + batchIdx * 1000 + i,
        path: '/browse',
        sku: 'TR-CONF-NAME',
      }));
      const res = await handleIngestTelemetry({
        body: {
          sessionId: 'sess_long_journey_01',
          visitorId: 'vis_long_01',
          events,
        },
        clientIp: '203.0.113.50',
        db,
        logger,
        nowMs,
      });
      expect(res.statusCode).toBe(202);
    }

    const sessionDoc = (
      await db.collection('telemetry_sessions').doc('sess_long_journey_01').get()
    ).data();
    expect(sessionDoc.steps).toHaveLength(MAX_SESSION_STEPS);
    expect(sessionDoc.stepCount).toBe(MAX_SESSION_STEPS);
    expect(sessionDoc.totalSteps).toBe(75);
    expect(sessionDoc.truncated).toBe(true);

    // Daily rollup still captures all 75 events accurately
    const daily = (await db.collection('telemetry_daily').doc('2026-12-25').get()).data();
    expect(daily.totalEvents).toBe(75);
    expect(daily.events.product_impression).toBe(75);
  });

  it('enforces per-IP rate limiting and blocks PII payloads before any Firestore writes', async () => {
    const sink = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
    const logger = createStructuredLogger({ sink });
    const nowMs = Date.UTC(2026, 11, 25, 19, 0, 0);

    // PII rejection must write zero docs
    const badRes = await handleIngestTelemetry({
      body: {
        sessionId: 'sess_pii_test_01',
        visitorId: 'vis_pii_01',
        events: [
          {
            e: 'search_query',
            ts: nowMs,
            path: '/browse',
            query: 'leak@example.com',
          },
        ],
      },
      clientIp: '198.51.100.77',
      db,
      fieldValue: FieldValue,
      logger,
      nowMs,
    });
    expect(badRes.statusCode).toBe(400);
    expect((await db.collection('telemetry_daily').get()).size).toBe(0);
    expect((await db.collection('telemetry_sessions').get()).size).toBe(0);

    // Pre-fill IP rate limit counter to the cap and verify next request gets 429
    for (let i = 0; i < TELEMETRY_IP_LIMIT_PER_HOUR; i += 1) {
      const ok = await handleIngestTelemetry({
        body: {
          sessionId: 'sess_rate_limit_01',
          visitorId: 'vis_rate_01',
          events: [{ e: 'page_view', ts: nowMs + i, path: '/browse' }],
        },
        clientIp: '198.51.100.99',
        db,
        logger,
        nowMs,
      });
      expect(ok.statusCode).toBe(202);
    }

    const blocked = await handleIngestTelemetry({
      body: {
        sessionId: 'sess_rate_limit_01',
        visitorId: 'vis_rate_01',
        events: [{ e: 'page_view', ts: nowMs + 999, path: '/browse' }],
      },
      clientIp: '198.51.100.99',
      db,
      logger,
      nowMs,
    });
    expect(blocked.statusCode).toBe(429);
  });
});
