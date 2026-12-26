import { createRequire } from 'node:module';

const FORBIDDEN_LOG_KEYS = new Set([
  'email',
  'customerEmail',
  'customerEmailNormalized',
  'customerName',
  'customerPhone',
  'phone',
  'shippingAddress',
  'address',
  'personalizationNote',
  'rawBody',
]);

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_REGEX = /(?<![A-Za-z0-9_])(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]?\d{3}[-.\s]?\d{4}(?![A-Za-z0-9_])/g;
const SESSION_ID_QUERY_REGEX = /([?&])session_id=[^&#\s]*/gi;

let cachedFirebaseLogger;

function loadFirebaseLogger() {
  if (cachedFirebaseLogger !== undefined) {
    return cachedFirebaseLogger;
  }
  try {
    const require = createRequire(import.meta.url);
    const mod = require('firebase-functions/logger');
    if (mod && typeof mod.info === 'function') {
      cachedFirebaseLogger = mod;
      return cachedFirebaseLogger;
    }
  } catch {
    // Fallback to console in unit tests or environments without firebase-functions
  }
  cachedFirebaseLogger = null;
  return null;
}

function scrubString(value) {
  return value
    .replace(SESSION_ID_QUERY_REGEX, '')
    .replace(EMAIL_REGEX, '[REDACTED_EMAIL]')
    .replace(PHONE_REGEX, '[REDACTED_PHONE]');
}

/**
 * Strip forbidden PII keys and scrub sensitive patterns before emitting structured logs.
 */
export function sanitizeLogMeta(meta = {}) {
  if (!meta || typeof meta !== 'object') {
    return {};
  }
  const clean = {};
  for (const [key, value] of Object.entries(meta)) {
    if (value === undefined) continue;
    if (FORBIDDEN_LOG_KEYS.has(key)) continue;
    if (typeof value === 'string') {
      clean[key] = scrubString(value);
    } else if (typeof value === 'number' || typeof value === 'boolean' || value === null) {
      clean[key] = value;
    } else if (Array.isArray(value)) {
      clean[key] = value
        .slice(0, 20)
        .map((item) => (typeof item === 'string' ? scrubString(item) : item));
    } else if (value instanceof Date) {
      clean[key] = value.toISOString();
    }
  }
  return clean;
}

function createConsoleFallbackSink() {
  const emit = (severity, message, meta) => {
    const payload = JSON.stringify({
      severity: severity.toUpperCase(),
      message,
      ...meta,
    });
    if (severity === 'error') {
      console.error(payload);
    } else if (severity === 'warn') {
      console.warn(payload);
    } else if (severity === 'debug') {
      console.debug(payload);
    } else {
      console.info(payload);
    }
  };
  return {
    debug: (message, meta) => emit('debug', message, meta),
    info: (message, meta) => emit('info', message, meta),
    warn: (message, meta) => emit('warn', message, meta),
    error: (message, meta) => emit('error', message, meta),
  };
}

/**
 * Create a lightweight structured JSON logger wrapper backed by `firebase-functions/logger`
 * when available, falling back to structured `console` JSON in unit tests.
 */
export function createStructuredLogger({ sink = null } = {}) {
  function resolveSink() {
    if (sink) return sink;
    return loadFirebaseLogger() || createConsoleFallbackSink();
  }

  function write(level, message, meta = {}) {
    const cleanMeta = sanitizeLogMeta(meta);
    const activeSink = resolveSink();
    const fn = activeSink[level] || activeSink.info;
    fn(message, cleanMeta);
    return cleanMeta;
  }

  return {
    debug: (message, meta) => write('debug', message, meta),
    info: (message, meta) => write('info', message, meta),
    warn: (message, meta) => write('warn', message, meta),
    error: (message, meta) => write('error', message, meta),
  };
}

export const defaultLogger = createStructuredLogger();

/**
 * Emit a standardized lifecycle log entry (`fn`, `outcome`, `durationMs`, `orderId`, `sku`, `errorCode`).
 */
export function logLifecycle(
  logger = defaultLogger,
  { fn, outcome, durationMs, orderId, sku, errorCode, ...extra } = {}
) {
  const safeLogger = logger && typeof logger.info === 'function' ? logger : defaultLogger;
  const meta = {
    type: 'function_lifecycle',
    fn,
    outcome,
    durationMs: Number.isFinite(durationMs) ? Math.max(0, Math.round(durationMs)) : 0,
    ...(orderId ? { orderId } : {}),
    ...(sku ? { sku } : {}),
    ...(errorCode ? { errorCode } : {}),
    ...extra,
  };

  if (outcome === 'error') {
    return safeLogger.error(`${fn} ${outcome}`, meta);
  }
  if (
    outcome === 'rejected' ||
    outcome === 'rate_limited' ||
    outcome === 'conflict' ||
    outcome === 'unauthorized' ||
    outcome === 'invalid'
  ) {
    return safeLogger.warn(`${fn} ${outcome}`, meta);
  }
  return safeLogger.info(`${fn} ${outcome}`, meta);
}

/**
 * Derive a compact, non-PII errorCode from an Error or HTTP status code.
 */
export function deriveErrorCode(err, fallback = 'internal_error') {
  if (!err) return fallback;
  if (typeof err.code === 'string' && err.code.trim()) {
    return err.code.trim().slice(0, 64);
  }
  if (Number.isInteger(err.statusCode)) {
    return `http_${err.statusCode}`;
  }
  if (typeof err.name === 'string' && err.name && err.name !== 'Error') {
    return err.name.slice(0, 64);
  }
  return fallback;
}
