import { isAnalyticsOptedOut, sanitizeAnalyticsUrl } from './analytics';
import { isLiveBackendEnabled } from '../services/ecommerceApi';

export const TELEMETRY_EVENTS = Object.freeze([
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

export const TELEMETRY_EVENT_SET = new Set(TELEMETRY_EVENTS);

export const FLUSH_INTERVAL_MS = 12_000;
export const MAX_BUFFER_SIZE = 15;
export const MAX_BATCH_SIZE = 30;

const SESSION_STORAGE_KEY = 'triya_telemetry_sid';
const VISITOR_STORAGE_KEY = 'triya_telemetry_vid';

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_REGEX = /(?<![A-Za-z0-9_])(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]?\d{3}[-.\s]?\d{4}(?![A-Za-z0-9_])/g;
const SESSION_ID_QUERY_REGEX = /([?&])session_id=[^&#\s]*/gi;
const QUERY_STRING_REGEX = /\?[^\s#"'`]+/g;
const SAFE_SKU_REGEX = /^[A-Za-z0-9_-]{2,64}$/;

const ALLOWED_FORMATS = new Set(['PHYSICAL', 'DIGITAL', 'SHOP']);

function buildIngestUrl() {
  const baseUrl = (import.meta.env?.VITE_FUNCTIONS_BASE_URL || '').trim();
  if (baseUrl) {
    return `${baseUrl.replace(/\/$/, '')}/ingestTelemetry`;
  }
  return '/api/ingestTelemetry';
}

function generateAnonymousUuid() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  // RFC-4122 v4 fallback for environments without crypto.randomUUID
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Scrub emails, US phone numbers, and sensitive query strings from free-text
 * telemetry fields such as `search_query` or `client_error`.
 */
export function sanitizeTelemetryText(input, maxLength = 80) {
  if (typeof input !== 'string') return '';
  const cleaned = input
    .replace(SESSION_ID_QUERY_REGEX, '')
    .replace(QUERY_STRING_REGEX, '')
    .replace(EMAIL_REGEX, '[redacted]')
    .replace(PHONE_REGEX, '[redacted]')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, maxLength);
}

/**
 * Strip query strings (including Stripe `session_id`) and hashes from a route path.
 */
export function sanitizeTelemetryPath(rawPath) {
  if (typeof rawPath !== 'string' || !rawPath.trim()) {
    return '/';
  }
  const stripped = sanitizeAnalyticsUrl(rawPath);
  const pathOnly = stripped.split('?')[0].split('#')[0].trim();
  if (!pathOnly) return '/';
  return (pathOnly.startsWith('/') ? pathOnly : `/${pathOnly}`).slice(0, 160);
}

/**
 * Build a strictly allowlisted, zero-PII telemetry event payload.
 * Returns `null` if the event name is not in `TELEMETRY_EVENTS`.
 */
export function sanitizeTelemetryEvent(eventName, props = {}, nowMs = Date.now()) {
  if (typeof eventName !== 'string' || !TELEMETRY_EVENT_SET.has(eventName)) {
    return null;
  }

  const raw = props && typeof props === 'object' ? props : {};
  const fallbackPath =
    typeof window !== 'undefined' && window.location?.pathname
      ? window.location.pathname
      : '/';

  const event = {
    e: eventName,
    ts: Number.isFinite(raw.ts) ? Math.trunc(raw.ts) : Math.trunc(nowMs),
    path: sanitizeTelemetryPath(typeof raw.path === 'string' ? raw.path : fallbackPath),
  };

  if (typeof raw.sku === 'string') {
    const sku = raw.sku.trim();
    if (SAFE_SKU_REGEX.test(sku)) {
      event.sku = sku;
    }
  }

  if (typeof raw.variantId === 'string' && raw.variantId.trim()) {
    event.variantId = sanitizeTelemetryText(raw.variantId, 80);
  }

  if (typeof raw.format === 'string') {
    const upper = raw.format.trim().toUpperCase();
    if (ALLOWED_FORMATS.has(upper)) {
      event.format = upper;
    }
  }

  if (typeof raw.tag === 'string' && raw.tag.trim()) {
    event.tag = sanitizeTelemetryText(raw.tag, 64);
  }

  if (typeof raw.query === 'string') {
    const q = sanitizeTelemetryText(raw.query, 80);
    if (q) {
      event.query = q;
    }
  }

  if (Number.isInteger(raw.qty) && raw.qty >= 1 && raw.qty <= 999) {
    event.qty = raw.qty;
  }

  if (Number.isInteger(raw.valueCents) && raw.valueCents >= 0 && raw.valueCents <= 10_000_000) {
    event.valueCents = raw.valueCents;
  }

  if (Number.isInteger(raw.itemCount) && raw.itemCount >= 0 && raw.itemCount <= 999) {
    event.itemCount = raw.itemCount;
  }

  if (typeof raw.shippingTier === 'string' && raw.shippingTier.trim()) {
    event.shippingTier = sanitizeTelemetryText(raw.shippingTier, 40);
  }

  if (typeof raw.faqId === 'string' && raw.faqId.trim()) {
    event.faqId = sanitizeTelemetryText(raw.faqId, 64);
  }

  if (typeof raw.outcome === 'string' && raw.outcome.trim()) {
    event.outcome = sanitizeTelemetryText(raw.outcome, 40);
  }

  if (typeof raw.errorCode === 'string' && raw.errorCode.trim()) {
    event.errorCode = sanitizeTelemetryText(raw.errorCode, 80);
  }

  if (typeof raw.context === 'string' && raw.context.trim()) {
    event.context = sanitizeTelemetryText(raw.context, 48);
  }

  if (typeof raw.platform === 'string' && raw.platform.trim()) {
    event.platform = sanitizeTelemetryText(raw.platform, 24).toLowerCase();
  }

  if (Number.isInteger(raw.imageIndex) && raw.imageIndex >= 0 && raw.imageIndex <= 50) {
    event.imageIndex = raw.imageIndex;
  }

  return event;
}

/**
 * Factory for a privacy-safe, batched first-party telemetry client.
 */
export function createTelemetryClient({
  isEnabled = isLiveBackendEnabled,
  isOptedOut = isAnalyticsOptedOut,
  endpoint = buildIngestUrl,
  fetchImpl = (...args) => globalThis.fetch(...args),
  sendBeaconImpl = (url, data) =>
    typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function'
      ? navigator.sendBeacon(url, data)
      : false,
  getSessionStorage = () => (typeof window !== 'undefined' ? window.sessionStorage : null),
  getLocalStorage = () => (typeof window !== 'undefined' ? window.localStorage : null),
  now = () => Date.now(),
  flushIntervalMs = FLUSH_INTERVAL_MS,
  maxBufferSize = MAX_BUFFER_SIZE,
} = {}) {
  let buffer = [];
  let flushTimer = null;
  let memorySessionId = null;
  let memoryVisitorId = null;
  let listenersCleanup = null;

  function resolveEndpoint() {
    return typeof endpoint === 'function' ? endpoint() : endpoint;
  }

  function getSessionId() {
    if (isOptedOut()) return null;
    if (memorySessionId) return memorySessionId;
    try {
      const storage = getSessionStorage();
      const existing = storage?.getItem(SESSION_STORAGE_KEY);
      if (existing && existing.length >= 8) {
        memorySessionId = existing;
        return memorySessionId;
      }
      const created = generateAnonymousUuid();
      storage?.setItem(SESSION_STORAGE_KEY, created);
      memorySessionId = created;
      return memorySessionId;
    } catch {
      memorySessionId = generateAnonymousUuid();
      return memorySessionId;
    }
  }

  function getVisitorId() {
    if (isOptedOut()) return null;
    if (memoryVisitorId) return memoryVisitorId;
    try {
      const storage = getLocalStorage();
      const existing = storage?.getItem(VISITOR_STORAGE_KEY);
      if (existing && existing.length >= 8) {
        memoryVisitorId = existing;
        return memoryVisitorId;
      }
      const created = generateAnonymousUuid();
      storage?.setItem(VISITOR_STORAGE_KEY, created);
      memoryVisitorId = created;
      return memoryVisitorId;
    } catch {
      memoryVisitorId = generateAnonymousUuid();
      return memoryVisitorId;
    }
  }

  function clearTimer() {
    if (flushTimer !== null) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
  }

  function scheduleFlush() {
    if (flushTimer !== null) return;
    flushTimer = setTimeout(() => {
      flushTimer = null;
      void flush({ useBeacon: false });
    }, flushIntervalMs);
  }

  async function flush({ useBeacon = false } = {}) {
    clearTimer();

    if (buffer.length === 0) {
      return { flushed: 0, sent: false };
    }

    if (isOptedOut() || !isEnabled()) {
      buffer = [];
      return { flushed: 0, sent: false };
    }

    const sessionId = getSessionId();
    const visitorId = getVisitorId();
    if (!sessionId || !visitorId) {
      buffer = [];
      return { flushed: 0, sent: false };
    }

    const batch = buffer.splice(0, MAX_BATCH_SIZE);
    const payload = JSON.stringify({
      sessionId,
      visitorId,
      events: batch,
    });
    const url = resolveEndpoint();

    if (buffer.length > 0) {
      scheduleFlush();
    }

    if (useBeacon) {
      try {
        const blob =
          typeof Blob !== 'undefined'
            ? new Blob([payload], { type: 'application/json' })
            : payload;
        const ok = sendBeaconImpl(url, blob);
        if (ok) {
          return { flushed: batch.length, sent: true, transport: 'beacon' };
        }
      } catch {
        // Fall through to keepalive fetch
      }
    }

    try {
      await fetchImpl(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: Boolean(useBeacon),
      });
      return { flushed: batch.length, sent: true, transport: 'fetch' };
    } catch {
      // Telemetry failures must never disrupt the shopper experience
      return { flushed: batch.length, sent: false, transport: 'fetch' };
    }
  }

  function track(eventName, props = {}) {
    if (isOptedOut() || !isEnabled()) {
      return false;
    }

    const sanitized = sanitizeTelemetryEvent(eventName, props, now());
    if (!sanitized) {
      return false;
    }

    // Ensure anonymous IDs are initialized once tracking is active
    getSessionId();
    getVisitorId();

    buffer.push(sanitized);

    if (buffer.length >= maxBufferSize) {
      void flush({ useBeacon: false });
    } else {
      scheduleFlush();
    }

    return true;
  }

  function initListeners() {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return () => {};
    }
    if (listenersCleanup) {
      return listenersCleanup;
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flush({ useBeacon: true });
      }
    };

    const onPageHide = () => {
      void flush({ useBeacon: true });
    };

    const onWindowError = (event) => {
      const code = sanitizeTelemetryText(
        event?.error?.name || event?.message || 'window_error',
        80
      );
      track('client_error', { errorCode: code || 'window_error' });
    };

    const onUnhandledRejection = (event) => {
      const reason = event?.reason;
      const rawCode =
        (reason && typeof reason === 'object' && (reason.code || reason.name || reason.message)) ||
        (typeof reason === 'string' ? reason : 'unhandled_rejection');
      track('client_error', {
        errorCode: sanitizeTelemetryText(String(rawCode), 80) || 'unhandled_rejection',
      });
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('error', onWindowError);
    window.addEventListener('unhandledrejection', onUnhandledRejection);

    listenersCleanup = () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('error', onWindowError);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
      listenersCleanup = null;
    };

    return listenersCleanup;
  }

  function getBufferSize() {
    return buffer.length;
  }

  function reset() {
    clearTimer();
    buffer = [];
    memorySessionId = null;
    memoryVisitorId = null;
    if (listenersCleanup) {
      listenersCleanup();
    }
  }

  return {
    track,
    flush,
    initListeners,
    getSessionId,
    getVisitorId,
    getBufferSize,
    reset,
  };
}

const defaultClient = createTelemetryClient();

export const trackTelemetry = (eventName, props = {}) => defaultClient.track(eventName, props);
export const flushTelemetry = (options = {}) => defaultClient.flush(options);
export const initTelemetryListeners = () => defaultClient.initListeners();
export const getTelemetrySessionId = () => defaultClient.getSessionId();
export const getTelemetryVisitorId = () => defaultClient.getVisitorId();
export const resetTelemetryForTests = () => defaultClient.reset();
