import { ShippingCarrier } from '../schemas/enums.js';

const HTML_ESCAPE_MAP = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
});

const CSV_FORMULA_PREFIXES = new Set(['=', '+', '-', '@', '\t', '\r']);

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_REGEX = /(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]?\d{3}[-.\s]?\d{4}\b/g;
const QUERY_STRING_REGEX = /\?[^\s#"'`]+/g;

const TRACKING_NUMBER_PATTERN = /^[A-Za-z0-9-]{5,64}$/;
const ORDER_NUMBER_PATTERN = /^(?:\d{10}|TR-\d{2}-[0-9A-HJKMNP-TV-Z]{6,7})$/;

/**
 * HTML-escape untrusted user strings (`& < > " '`) before email or HTML rendering.
 */
export function escapeHtml(input) {
  if (input === null || input === undefined) {
    return '';
  }
  return String(input).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

/**
 * Neutralize spreadsheet formula injection in CSV exports (TDD §5.2).
 * Prefixes cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'`.
 */
export function neutralizeCsvCell(value) {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (str.length > 0 && CSV_FORMULA_PREFIXES.has(str[0])) {
    return `'${str}`;
  }
  return str;
}

/**
 * Format a row of values as a formula-safe, RFC-4180-quoted CSV line.
 */
export function formatCsvRow(cells) {
  if (!Array.isArray(cells)) {
    throw new TypeError('cells must be an array');
  }
  return cells
    .map((cell) => {
      const safe = neutralizeCsvCell(cell);
      if (/[",\n\r]/.test(safe)) {
        return `"${safe.replace(/"/g, '""')}"`;
      }
      return safe;
    })
    .join(',');
}

/**
 * Scrub emails, US phone numbers, and URL query strings from diagnostic text.
 */
export function scrubPiiText(input) {
  if (input === null || input === undefined) {
    return '';
  }
  return String(input)
    .replace(QUERY_STRING_REGEX, '')
    .replace(EMAIL_REGEX, '[REDACTED_EMAIL]')
    .replace(PHONE_REGEX, '[REDACTED_PHONE]');
}

/**
 * Sanitize and allowlist support ticket diagnostics (`route`, `recentErrors`, etc.).
 */
export function scrubSupportDiagnostics(diagnostics = {}) {
  if (!diagnostics || typeof diagnostics !== 'object') {
    return {};
  }

  const result = {};

  if (typeof diagnostics.route === 'string') {
    const cleanRoute = scrubPiiText(diagnostics.route).split('#')[0].trim();
    if (cleanRoute) {
      result.route = cleanRoute.slice(0, 240);
    }
  }

  if (typeof diagnostics.screenContext === 'string' && diagnostics.screenContext.trim()) {
    result.screenContext = scrubPiiText(diagnostics.screenContext).trim().slice(0, 120);
  }

  if (typeof diagnostics.supportTopic === 'string' && diagnostics.supportTopic.trim()) {
    result.supportTopic = scrubPiiText(diagnostics.supportTopic).trim().slice(0, 80);
  }

  if (typeof diagnostics.orderNumber === 'string' && diagnostics.orderNumber.trim()) {
    const trimmedOrder = diagnostics.orderNumber.trim();
    const upperOrder = trimmedOrder.toUpperCase();
    result.orderNumber = ORDER_NUMBER_PATTERN.test(upperOrder)
      ? upperOrder.slice(0, 40)
      : scrubPiiText(trimmedOrder).trim().slice(0, 40);
  }

  if (Array.isArray(diagnostics.recentErrors)) {
    result.recentErrors = diagnostics.recentErrors
      .filter((entry) => typeof entry === 'string' && entry.trim().length > 0)
      .slice(0, 20)
      .map((entry) => scrubPiiText(entry).trim().slice(0, 500));
  }

  if (typeof diagnostics.userAgent === 'string' && diagnostics.userAgent.trim()) {
    result.userAgent = diagnostics.userAgent.trim().slice(0, 300);
  }

  if (typeof diagnostics.viewport === 'string' && diagnostics.viewport.trim()) {
    result.viewport = diagnostics.viewport.trim().slice(0, 40);
  }

  if (typeof diagnostics.appVersion === 'string' && diagnostics.appVersion.trim()) {
    result.appVersion = diagnostics.appVersion.trim().slice(0, 40);
  }

  return result;
}

/**
 * Server-side carrier tracking URL builder from strict carrier allowlist (TDD §2.3 & §3).
 * Never accepts arbitrary user-supplied URLs.
 */
export function buildTrackingUrl(carrier, trackingNumber) {
  const trimmed = typeof trackingNumber === 'string' ? trackingNumber.trim() : '';
  if (!TRACKING_NUMBER_PATTERN.test(trimmed)) {
    throw new RangeError('trackingNumber must be 5–64 alphanumeric/hyphen characters');
  }

  const encoded = encodeURIComponent(trimmed);

  switch (carrier) {
    case ShippingCarrier.USPS:
      return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${encoded}`;
    case ShippingCarrier.UPS:
      return `https://www.ups.com/track?tracknum=${encoded}`;
    case ShippingCarrier.FEDEX:
      return `https://www.fedex.com/fedextrack/?trknbr=${encoded}`;
    case ShippingCarrier.DHL:
      return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${encoded}`;
    case ShippingCarrier.OTHER:
      return null;
    default:
      throw new RangeError(`Unsupported shipping carrier: ${String(carrier)}`);
  }
}
