import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createTelemetryClient,
  FLUSH_INTERVAL_MS,
  MAX_BUFFER_SIZE,
  sanitizeTelemetryEvent,
  sanitizeTelemetryPath,
  sanitizeTelemetryText,
  TELEMETRY_EVENTS,
} from '../../src/utils/telemetry';
import {
  containsForbiddenPii,
  handleIngestTelemetry,
  MAX_EVENTS_PER_BATCH,
  MAX_PAYLOAD_BYTES,
} from '../../functions/ecommerce/ingestTelemetry.js';
import {
  createStructuredLogger,
  deriveErrorCode,
  logLifecycle,
  sanitizeLogMeta,
} from '../../functions/ecommerce/logger.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    size: () => map.size,
  };
}

describe('First-Party Telemetry Client (src/utils/telemetry.js)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('strictly honors GPC opt-out (no buffering, no storage, no network calls)', async () => {
    const fetchImpl = vi.fn();
    const sendBeaconImpl = vi.fn(() => true);
    const sessionStore = createMemoryStorage();
    const localStore = createMemoryStorage();

    const client = createTelemetryClient({
      isEnabled: () => true,
      isOptedOut: () => true,
      fetchImpl,
      sendBeaconImpl,
      getSessionStorage: () => sessionStore,
      getLocalStorage: () => localStore,
    });

    expect(client.track('page_view', { path: '/browse' })).toBe(false);
    expect(client.getSessionId()).toBeNull();
    expect(client.getVisitorId()).toBeNull();
    expect(client.getBufferSize()).toBe(0);
    expect(sessionStore.size()).toBe(0);
    expect(localStore.size()).toBe(0);

    await client.flush({ useBeacon: true });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(sendBeaconImpl).not.toHaveBeenCalled();
  });

  it('is a graceful no-op when live backend is disabled', async () => {
    const fetchImpl = vi.fn();
    const client = createTelemetryClient({
      isEnabled: () => false,
      isOptedOut: () => false,
      fetchImpl,
      getSessionStorage: () => createMemoryStorage(),
      getLocalStorage: () => createMemoryStorage(),
    });

    expect(client.track('add_to_cart', { sku: 'TR-CONF-NAME', qty: 1 })).toBe(false);
    vi.advanceTimersByTime(FLUSH_INTERVAL_MS * 2);
    await client.flush();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('buffers events in memory and flushes on the 12-second interval', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 202 }));
    const sessionStore = createMemoryStorage();
    const localStore = createMemoryStorage();

    const client = createTelemetryClient({
      isEnabled: () => true,
      isOptedOut: () => false,
      endpoint: '/api/ingestTelemetry',
      fetchImpl,
      getSessionStorage: () => sessionStore,
      getLocalStorage: () => localStore,
      now: () => 1767000000000,
    });

    client.track('page_view', { path: '/browse?session_id=cs_live_secret' });
    client.track('tag_filter', { tag: 'Confetti' });

    expect(client.getBufferSize()).toBe(2);
    expect(fetchImpl).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(FLUSH_INTERVAL_MS);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, options] = fetchImpl.mock.calls[0];
    expect(url).toBe('/api/ingestTelemetry');
    expect(options.method).toBe('POST');

    const body = JSON.parse(options.body);
    expect(body.sessionId).toBeTruthy();
    expect(body.visitorId).toBeTruthy();
    expect(body.events).toHaveLength(2);
    expect(body.events[0]).toEqual({
      e: 'page_view',
      ts: 1767000000000,
      path: '/browse',
    });
    expect(body.events[1].e).toBe('tag_filter');
    expect(body.events[1].tag).toBe('Confetti');
    expect(client.getBufferSize()).toBe(0);
  });

  it('flushes immediately once the buffer reaches 15 events', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 202 }));
    const client = createTelemetryClient({
      isEnabled: () => true,
      isOptedOut: () => false,
      fetchImpl,
      getSessionStorage: () => createMemoryStorage(),
      getLocalStorage: () => createMemoryStorage(),
      now: () => 1767000000000,
    });

    for (let i = 0; i < MAX_BUFFER_SIZE - 1; i += 1) {
      client.track('product_impression', { sku: `TR-SKU-${i + 1}` });
    }
    expect(fetchImpl).not.toHaveBeenCalled();

    client.track('product_click', { sku: 'TR-SKU-1' });
    await Promise.resolve();

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const body = JSON.parse(fetchImpl.mock.calls[0][1].body);
    expect(body.events).toHaveLength(MAX_BUFFER_SIZE);
    expect(client.getBufferSize()).toBe(0);
  });

  it('flushes via navigator.sendBeacon on visibilitychange (hidden) and pagehide, and captures client_error', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 202 }));
    const sendBeaconImpl = vi.fn(() => true);
    const client = createTelemetryClient({
      isEnabled: () => true,
      isOptedOut: () => false,
      fetchImpl,
      sendBeaconImpl,
      getSessionStorage: () => createMemoryStorage(),
      getLocalStorage: () => createMemoryStorage(),
      now: () => 1767000000000,
    });

    const cleanup = client.initListeners();
    try {
      // Trigger global window error containing PII
      window.dispatchEvent(
        new ErrorEvent('error', {
          message: 'Crash for buyer@example.com on /order/success?session_id=cs_123',
        })
      );
      expect(client.getBufferSize()).toBe(1);

      // Simulate tab hidden -> visibilitychange beacon flush
      Object.defineProperty(document, 'visibilityState', {
        value: 'hidden',
        configurable: true,
      });
      document.dispatchEvent(new Event('visibilitychange'));

      expect(sendBeaconImpl).toHaveBeenCalledTimes(1);
      expect(client.getBufferSize()).toBe(0);

      // Buffer another event and trigger pagehide -> beacon flush
      client.track('etsy_clickout', { sku: 'TR-CONF-NAME', format: 'DIGITAL' });
      window.dispatchEvent(new Event('pagehide'));
      expect(sendBeaconImpl).toHaveBeenCalledTimes(2);
    } finally {
      cleanup();
    }
  });

  it('sanitizes events by stripping PII keys, query strings, emails, and phones', () => {
    expect(sanitizeTelemetryPath('/order/success?session_id=cs_test_123&email=a@b.com')).toBe(
      '/order/success'
    );
    expect(
      sanitizeTelemetryText('Call 512-555-0199 or email me@test.com ?session_id=cs_999')
    ).toBe('Call [redacted] or email [redacted]');

    const sanitized = sanitizeTelemetryEvent(
      'add_to_cart',
      {
        sku: 'TR-CONF-NAME',
        variantId: 'gold_100',
        qty: 2,
        valueCents: 4200,
        path: '/browse?session_id=cs_secret',
        // Forbidden PII fields that must be stripped
        email: 'buyer@example.com',
        personalizationNote: 'Happy Birthday Maya!',
        shippingAddress: '123 Main St',
        customerName: 'Jane Doe',
      },
      1767000000000
    );

    expect(sanitized).toEqual({
      e: 'add_to_cart',
      ts: 1767000000000,
      path: '/browse',
      sku: 'TR-CONF-NAME',
      variantId: 'gold_100',
      qty: 2,
      valueCents: 4200,
    });
    expect(sanitizeTelemetryEvent('unknown_event', {})).toBeNull();
    expect(TELEMETRY_EVENTS).toContain('shipping_upgrade_select');
    expect(TELEMETRY_EVENTS).toContain('faq_deflected');
  });
});

describe('Backend Telemetry Ingestion & Structured Logger (Unit)', () => {
  const createNoopLogger = () => ({
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  });

  it('rejects oversized payloads (> 16 KB) with HTTP 413', async () => {
    const logger = createNoopLogger();
    const res = await handleIngestTelemetry({
      body: { sessionId: 'sess_12345678', visitorId: 'vis_12345678', events: [] },
      rawByteLength: MAX_PAYLOAD_BYTES + 1,
      db: {},
      logger,
    });
    expect(res.statusCode).toBe(413);
    expect(logger.warn).toHaveBeenCalled();
  });

  it('rejects batches exceeding 30 events, unknown event names, and extra PII keys with HTTP 400', async () => {
    const logger = createNoopLogger();

    // > 30 events
    const tooMany = Array.from({ length: MAX_EVENTS_PER_BATCH + 1 }, (_, i) => ({
      e: 'page_view',
      ts: 1767000000000 + i,
      path: '/browse',
    }));
    const resMany = await handleIngestTelemetry({
      body: { sessionId: 'sess_12345678', visitorId: 'vis_12345678', events: tooMany },
      db: {},
      logger,
    });
    expect(resMany.statusCode).toBe(400);

    // Unknown event name
    const resUnknown = await handleIngestTelemetry({
      body: {
        sessionId: 'sess_12345678',
        visitorId: 'vis_12345678',
        events: [{ e: 'evil_custom_event', ts: 1767000000000, path: '/browse' }],
      },
      db: {},
      logger,
    });
    expect(resUnknown.statusCode).toBe(400);

    // Extra PII property rejected by .strict()
    const resExtra = await handleIngestTelemetry({
      body: {
        sessionId: 'sess_12345678',
        visitorId: 'vis_12345678',
        events: [
          {
            e: 'add_to_cart',
            ts: 1767000000000,
            path: '/browse',
            personalizationNote: 'Secret name',
          },
        ],
      },
      db: {},
      logger,
    });
    expect(resExtra.statusCode).toBe(400);
  });

  it('rejects raw emails, phone numbers, and session_id query strings inside telemetry values', async () => {
    const logger = createNoopLogger();

    expect(containsForbiddenPii('user@example.com')).toBe(true);
    expect(containsForbiddenPii('512-555-0199')).toBe(true);
    expect(containsForbiddenPii('/order/success?session_id=cs_live_123')).toBe(true);
    expect(containsForbiddenPii('gold confetti')).toBe(false);

    const resEmail = await handleIngestTelemetry({
      body: {
        sessionId: 'sess_12345678',
        visitorId: 'vis_12345678',
        events: [{ e: 'search_query', ts: 1767000000000, path: '/browse', query: 'a@b.com' }],
      },
      db: {},
      logger,
    });
    expect(resEmail.statusCode).toBe(400);

    const resQuery = await handleIngestTelemetry({
      body: {
        sessionId: 'sess_12345678',
        visitorId: 'vis_12345678',
        events: [{ e: 'page_view', ts: 1767000000000, path: '/order/success?session_id=cs_1' }],
      },
      db: {},
      logger,
    });
    expect(resQuery.statusCode).toBe(400);
  });

  it('structured logger strips PII keys, redacts sensitive strings, and routes lifecycle severities', () => {
    const sink = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    const logger = createStructuredLogger({ sink });

    const clean = sanitizeLogMeta({
      orderId: 'ord_123',
      email: 'secret@example.com',
      personalizationNote: 'Maya',
      note: 'Reach out to secret@example.com or 512-555-0199',
    });
    expect(clean.orderId).toBe('ord_123');
    expect(clean.email).toBeUndefined();
    expect(clean.personalizationNote).toBeUndefined();
    expect(clean.note).toContain('[REDACTED_EMAIL]');
    expect(clean.note).toContain('[REDACTED_PHONE]');

    logLifecycle(logger, {
      fn: 'createCheckoutSession',
      outcome: 'ok',
      durationMs: 42.6,
      sku: 'TR-CONF-NAME',
    });
    expect(sink.info).toHaveBeenCalledWith(
      'createCheckoutSession ok',
      expect.objectContaining({
        type: 'function_lifecycle',
        fn: 'createCheckoutSession',
        outcome: 'ok',
        durationMs: 43,
        sku: 'TR-CONF-NAME',
      })
    );

    logLifecycle(logger, {
      fn: 'adminUpdateFulfillment',
      outcome: 'conflict',
      durationMs: 12,
      orderId: 'ord_123',
      errorCode: deriveErrorCode({ statusCode: 409 }),
    });
    expect(sink.warn).toHaveBeenCalledWith(
      'adminUpdateFulfillment conflict',
      expect.objectContaining({
        orderId: 'ord_123',
        errorCode: 'http_409',
      })
    );

    logLifecycle(logger, {
      fn: 'stripeWebhook',
      outcome: 'error',
      durationMs: 99,
      errorCode: deriveErrorCode(new TypeError('boom')),
    });
    expect(sink.error).toHaveBeenCalledWith(
      'stripeWebhook error',
      expect.objectContaining({
        errorCode: 'TypeError',
      })
    );
  });
});
