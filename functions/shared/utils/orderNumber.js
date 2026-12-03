import { randomBytes } from 'node:crypto';

/**
 * Crockford Base32 alphabet (32 unambiguous uppercase symbols; excludes I, L, O, U).
 */
export const CROCKFORD_BASE32_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

const ORDER_NUMBER_PATTERN = /^TR-\d{2}-[0-9A-HJKMNP-TV-Z]{6,7}$/;

/**
 * Generate a random, un-enumerable display order number (`TR-YY-XXXXXX`).
 * Uses `crypto.randomBytes` with uniform 5-bit masking (32 symbols = exact power of 2, zero modulo bias).
 */
export function generateOrderNumber({ year = new Date().getUTCFullYear(), length = 6 } = {}) {
  if (!Number.isInteger(year) || year < 2000 || year > 2099) {
    throw new RangeError('year must be an integer between 2000 and 2099');
  }
  if (!Number.isInteger(length) || length < 6 || length > 7) {
    throw new RangeError('length must be 6 or 7');
  }

  const yy = String(year % 100).padStart(2, '0');
  const bytes = randomBytes(length);
  let suffix = '';
  for (let i = 0; i < length; i += 1) {
    // 0x1f = 31 -> uniform index into 32-char Crockford Base32 alphabet
    suffix += CROCKFORD_BASE32_ALPHABET[bytes[i] & 0x1f];
  }
  return `TR-${yy}-${suffix}`;
}

/**
 * Validate whether a string matches the Crockford Base32 `TR-YY-XXXXXX` format.
 */
export function isValidOrderNumber(value) {
  return typeof value === 'string' && ORDER_NUMBER_PATTERN.test(value);
}
