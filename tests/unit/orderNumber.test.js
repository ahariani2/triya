import { describe, expect, it } from 'vitest';
import {
  CROCKFORD_BASE32_ALPHABET,
  generateOrderNumber,
  isValidOrderNumber,
} from '../../shared/utils/orderNumber.js';

describe('shared/utils/orderNumber', () => {
  it('uses the exact 32-char Crockford Base32 alphabet excluding I, L, O, U', () => {
    expect(CROCKFORD_BASE32_ALPHABET).toHaveLength(32);
    expect(CROCKFORD_BASE32_ALPHABET).not.toMatch(/[ILOU]/);
  });

  it('generates valid TR-YY-XXXXXX order numbers with randomness', () => {
    const generated = new Set();
    for (let i = 0; i < 200; i += 1) {
      const num = generateOrderNumber({ year: 2026 });
      expect(num).toMatch(/^TR-26-[0-9A-HJKMNP-TV-Z]{6}$/);
      expect(isValidOrderNumber(num)).toBe(true);
      generated.add(num);
    }
    expect(generated.size).toBe(200);
  });

  it('supports 7-character suffix and default year', () => {
    const num7 = generateOrderNumber({ year: 2026, length: 7 });
    expect(num7).toMatch(/^TR-26-[0-9A-HJKMNP-TV-Z]{7}$/);
    expect(isValidOrderNumber(num7)).toBe(true);

    const defaultNum = generateOrderNumber();
    expect(isValidOrderNumber(defaultNum)).toBe(true);
  });

  it('rejects invalid year, length, or malformed order numbers', () => {
    expect(() => generateOrderNumber({ year: 1999 })).toThrow(RangeError);
    expect(() => generateOrderNumber({ length: 5 })).toThrow(RangeError);
    expect(() => generateOrderNumber({ length: 8 })).toThrow(RangeError);

    expect(isValidOrderNumber('TR-26-IIIIII')).toBe(false);
    expect(isValidOrderNumber('TR-26-12345')).toBe(false);
    expect(isValidOrderNumber(null)).toBe(false);
  });
});
