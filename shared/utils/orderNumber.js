import { randomInt } from 'node:crypto';

/**
 * Legacy Crockford Base32 alphabet retained for backwards-compatible validation.
 */
export const CROCKFORD_BASE32_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export const NUMERIC_ORDER_NUMBER_PATTERN = /^\d{10}$/;
export const LEGACY_ORDER_NUMBER_PATTERN = /^TR-\d{2}-[0-9A-HJKMNP-TV-Z]{6,7}$/;
export const ORDER_NUMBER_PATTERN = /^(?:\d{10}|TR-\d{2}-[0-9A-HJKMNP-TV-Z]{6,7})$/;

/**
 * Generate a clean 10-digit all-numeric display order number (`YY` + 8 cryptographically random digits,
 * e.g. `2648192045`). Uses `crypto.randomInt` (rejection-sampled, zero modulo bias).
 */
export function generateOrderNumber({ year = new Date().getUTCFullYear() } = {}) {
  if (!Number.isInteger(year) || year < 2000 || year > 2099) {
    throw new RangeError('year must be an integer between 2000 and 2099');
  }

  const yy = String(year % 100).padStart(2, '0');
  const randomDigits = String(randomInt(0, 100_000_000)).padStart(8, '0');
  return `${yy}${randomDigits}`;
}

/**
 * Validate whether a string matches either the 10-digit numeric order ID format
 * (`2648192045`) or the legacy Crockford Base32 `TR-YY-XXXXXX` format.
 */
export function isValidOrderNumber(value) {
  return typeof value === 'string' && ORDER_NUMBER_PATTERN.test(value);
}
