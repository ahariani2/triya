import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { checkAndIncrementRateLimit } from './rateLimit.js';
import { defaultLogger, logLifecycle } from './logger.js';

export const TELEMETRY_EVENT_NAMES = Object.freeze([
  'page_view',
  'product_impression',
  'product_click',
  'modal_open',
  'image_swipe',
  'variant_select',
  'search_query',
  'tag_filter',
  'add_to_cart',
  'remove_from_cart',
  'cart_open',
  'shipping_upgrade_select',
  'checkout_started',
  'checkout_error',
  'etsy_clickout',
  'faq_view',
  'faq_deflected',
  'support_submitted',
  'order_lookup',
  'client_error',
]);

export const MAX_EVENTS_PER_BATCH = 30;
export const MAX_PAYLOAD_BYTES = 16 * 1024; // 16 KB hard cap
export const MAX_SESSION_STEPS = 50;
export const SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 days
export const TELEMETRY_IP_LIMIT_PER_HOUR = 60;

const SAFE_ID_REGEX = /^[A-Za-z0-9_-]{8,80}$/;
const SAFE_SKU_REGEX = /^[A-Za-z0-9_-]{2,64}$/;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_REGEX = /(?<![A-Za-z0-9_])(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]?\d{3}[-.\s]?\d{4}(?![A-Za-z0-9_])/;
const SESSION_ID_QUERY_REGEX = /[?&]session_id=/i;

export const TelemetryEventNameSchema = z.enum(TELEMETRY_EVENT_NAMES);

export const TelemetryEventSchema = z
  .object({
    e: TelemetryEventNameSchema,
    ts: z.number().int().positive(),
    path: z.string().trim().min(1).max(160).default('/'),
    sku: z.string().trim().regex(SAFE_SKU_REGEX, 'Invalid SKU format').optional(),
    variantId: z.string().trim().min(1).max(80).optional(),
    format: z.enum(['PHYSICAL', 'DIGITAL', 'SHOP']).optional(),
    tag: z.string().trim().min(1).max(64).optional(),
    query: z.string().trim().min(1).max(80).optional(),
    qty: z.number().int().min(1).max(999).optional(),
    valueCents: z.number().int().min(0).max(10_000_000).optional(),
    itemCount: z.number().int().min(0).max(999).optional(),
    shippingTier: z.string().trim().min(1).max(40).optional(),
    faqId: z.string().trim().min(1).max(64).optional(),
    outcome: z.string().trim().min(1).max(40).optional(),
    errorCode: z.string().trim().min(1).max(80).optional(),
    context: z.string().trim().min(1).max(48).optional(),
    platform: z.string().trim().min(1).max(24).optional(),
    imageIndex: z.number().int().min(0).max(50).optional(),
  })
  .strict();

export const IngestTelemetryRequestSchema = z
  .object({
    sessionId: z.string().trim().regex(SAFE_ID_REGEX, 'Invalid sessionId'),
    visitorId: z.string().trim().regex(SAFE_ID_REGEX, 'Invalid visitorId'),
    events: z.array(TelemetryEventSchema).min(1).max(MAX_EVENTS_PER_BATCH),
  })
  .strict();

/**
 * Detect raw emails, US phone numbers, or Stripe `session_id` query strings in telemetry values.
 */
export function containsForbiddenPii(value) {
  if (typeof value !== 'string' || !value) return false;
  return (
    EMAIL_REGEX.test(value) ||
    PHONE_REGEX.test(value) ||
    SESSION_ID_QUERY_REGEX.test(value)
  );
}

function batchContainsPii(events) {
  const stringFields = [
    'path',
    'sku',
    'variantId',
    'tag',
    'query',
    'shippingTier',
    'faqId',
    'outcome',
    'errorCode',
    'context',
    'platform',
  ];
  for (const ev of events) {
    if (ev.path.includes('?')) {
      return true;
    }
    for (const field of stringFields) {
      if (containsForbiddenPii(ev[field])) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Pure, dependency-injected `ingestTelemetry` HTTP handler.
 *
 * Uses a 3-tier low-Firestore-read-cost architecture:
 * 1. Structured Cloud Logging (`firebase-functions/logger`): emits every raw event as JSON.
 * 2. Daily Pre-Aggregated Funnel Rollups (`telemetry_daily/YYYY-MM-DD`): atomic FieldValue.increment(n).
 * 3. Compact Session Journeys (`telemetry_sessions/{sessionId}`, 90-day TTL): capped at 50 steps.
 */
export async function handleIngestTelemetry({
  body,
  rawByteLength = null,
  clientIp = '0.0.0.0',
  db,
  fieldValue = FieldValue,
  logger = defaultLogger,
  nowMs = Date.now(),
}) {
  const startMs = Date.now();

  let byteSize = rawByteLength;
  if (typeof byteSize !== 'number') {
    try {
      byteSize = Buffer.byteLength(JSON.stringify(body ?? {}), 'utf8');
    } catch {
      logLifecycle(logger, {
        fn: 'ingestTelemetry',
        outcome: 'invalid',
        durationMs: Date.now() - startMs,
        errorCode: 'unserializable_payload',
      });
      return { statusCode: 400, body: { error: 'Invalid telemetry payload' } };
    }
  }

  if (byteSize > MAX_PAYLOAD_BYTES) {
    logLifecycle(logger, {
      fn: 'ingestTelemetry',
      outcome: 'rejected',
      durationMs: Date.now() - startMs,
      errorCode: 'payload_too_large',
    });
    return {
      statusCode: 413,
      body: { error: `Telemetry payload exceeds ${MAX_PAYLOAD_BYTES} byte limit` },
    };
  }

  const parsed = IngestTelemetryRequestSchema.safeParse(body);
  if (!parsed.success) {
    logLifecycle(logger, {
      fn: 'ingestTelemetry',
      outcome: 'invalid',
      durationMs: Date.now() - startMs,
      errorCode: 'schema_validation_failed',
    });
    return {
      statusCode: 400,
      body: { error: 'Invalid telemetry payload' },
    };
  }

  const { sessionId, visitorId, events } = parsed.data;

  if (batchContainsPii(events)) {
    logLifecycle(logger, {
      fn: 'ingestTelemetry',
      outcome: 'rejected',
      durationMs: Date.now() - startMs,
      errorCode: 'pii_rejected',
    });
    return {
      statusCode: 400,
      body: { error: 'Telemetry payload rejected: PII or query strings are not permitted' },
    };
  }

  const rateResult = await checkAndIncrementRateLimit({
    db,
    namespace: 'telemetry_ip',
    key: clientIp,
    limit: TELEMETRY_IP_LIMIT_PER_HOUR,
    nowMs,
  });
  if (!rateResult.allowed) {
    logLifecycle(logger, {
      fn: 'ingestTelemetry',
      outcome: 'rate_limited',
      durationMs: Date.now() - startMs,
      errorCode: 'rate_limit_exceeded',
    });
    return {
      statusCode: 429,
      body: { error: 'Telemetry rate limit exceeded' },
    };
  }

  const nowDate = new Date(nowMs);
  const dayKey = nowDate.toISOString().slice(0, 10);

  // Tier 1: Structured Cloud Logging (near-zero cost, BigQuery Log Sink ready)
  const eventCounts = new Map();
  const skuEventCounts = new Map();

  for (const ev of events) {
    logger.info('telemetry_event', {
      type: 'telemetry_event',
      event: ev.e,
      sessionId,
      visitorId,
      ...(ev.sku ? { sku: ev.sku } : {}),
      path: ev.path,
      ts: ev.ts,
      ...(ev.variantId ? { variantId: ev.variantId } : {}),
      ...(ev.format ? { format: ev.format } : {}),
      ...(ev.tag ? { tag: ev.tag } : {}),
      ...(ev.query ? { query: ev.query } : {}),
      ...(ev.qty !== undefined ? { qty: ev.qty } : {}),
      ...(ev.valueCents !== undefined ? { valueCents: ev.valueCents } : {}),
      ...(ev.itemCount !== undefined ? { itemCount: ev.itemCount } : {}),
      ...(ev.shippingTier ? { shippingTier: ev.shippingTier } : {}),
      ...(ev.faqId ? { faqId: ev.faqId } : {}),
      ...(ev.outcome ? { outcome: ev.outcome } : {}),
      ...(ev.errorCode ? { errorCode: ev.errorCode } : {}),
      ...(ev.context ? { context: ev.context } : {}),
      ...(ev.platform ? { platform: ev.platform } : {}),
      ...(ev.imageIndex !== undefined ? { imageIndex: ev.imageIndex } : {}),
    });

    eventCounts.set(ev.e, (eventCounts.get(ev.e) || 0) + 1);
    if (ev.sku) {
      const skuMap = skuEventCounts.get(ev.sku) || new Map();
      skuMap.set(ev.e, (skuMap.get(ev.e) || 0) + 1);
      skuEventCounts.set(ev.sku, skuMap);
    }
  }

  // Tier 2: Daily Pre-Aggregated Funnel Rollups (1 write per batch -> 30 reads for a 30-day dashboard)
  const eventIncrements = {};
  for (const [eventName, count] of eventCounts.entries()) {
    eventIncrements[eventName] = fieldValue.increment(count);
  }

  const skuIncrements = {};
  for (const [sku, skuMap] of skuEventCounts.entries()) {
    skuIncrements[sku] = {};
    for (const [eventName, count] of skuMap.entries()) {
      skuIncrements[sku][eventName] = fieldValue.increment(count);
    }
  }

  const dailyPayload = {
    date: dayKey,
    totalEvents: fieldValue.increment(events.length),
    events: eventIncrements,
    ...(Object.keys(skuIncrements).length > 0 ? { skus: skuIncrements } : {}),
    updatedAt: nowDate,
  };

  await db.collection('telemetry_daily').doc(dayKey).set(dailyPayload, { merge: true });

  // Tier 3: Compact Session Journeys (1 read per session, capped at 50 lightweight steps, 90d TTL)
  const sessionRef = db.collection('telemetry_sessions').doc(sessionId);
  const compactIncoming = events.map((ev) => ({
    e: ev.e,
    ...(ev.sku ? { sku: ev.sku } : {}),
    ...(ev.path ? { path: ev.path } : {}),
    ts: ev.ts,
  }));

  const sessionResult = await db.runTransaction(async (tx) => {
    const snap = await tx.get(sessionRef);
    const existing = snap.exists ? snap.data() : null;
    const existingSteps = Array.isArray(existing?.steps) ? existing.steps : [];
    const remainingSlots = Math.max(0, MAX_SESSION_STEPS - existingSteps.length);
    const nextSteps =
      remainingSlots > 0
        ? [...existingSteps, ...compactIncoming.slice(0, remainingSlots)]
        : existingSteps.slice(0, MAX_SESSION_STEPS);

    const totalSteps = (existing?.totalSteps ?? existingSteps.length) + compactIncoming.length;
    const truncated = totalSteps > MAX_SESSION_STEPS;

    tx.set(sessionRef, {
      sessionId,
      visitorId: existing?.visitorId || visitorId,
      firstSeenAt: existing?.firstSeenAt || nowDate,
      lastSeenAt: nowDate,
      expiresAt: new Date(nowMs + SESSION_TTL_MS),
      stepCount: nextSteps.length,
      totalSteps,
      truncated,
      steps: nextSteps,
    });

    return { stepCount: nextSteps.length, totalSteps, truncated };
  });

  logLifecycle(logger, {
    fn: 'ingestTelemetry',
    outcome: 'ok',
    durationMs: Date.now() - startMs,
    eventCount: events.length,
    dayKey,
  });

  return {
    statusCode: 202,
    body: {
      accepted: events.length,
      dayKey,
      sessionSteps: sessionResult.stepCount,
      totalSteps: sessionResult.totalSteps,
      truncated: sessionResult.truncated,
    },
  };
}
