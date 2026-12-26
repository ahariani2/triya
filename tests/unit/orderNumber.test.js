import { describe, expect, it } from 'vitest';
import {
  CROCKFORD_BASE32_ALPHABET,
  generateOrderNumber,
  isValidOrderNumber,
} from '../../shared/utils/orderNumber.js';
import { OrderNumberSchema } from '../../shared/schemas/order.js';

describe('shared/utils/orderNumber', () => {
  it('retains the 32-char Crockford Base32 alphabet constant for legacy compatibility', () => {
    expect(CROCKFORD_BASE32_ALPHABET).toHaveLength(32);
    expect(CROCKFORD_BASE32_ALPHABET).not.toMatch(/[ILOU]/);
  });

  it('generates valid 10-digit all-numeric YYXXXXXXXX order numbers with randomness', () => {
    const generated = new Set();
    for (let i = 0; i < 200; i += 1) {
      const num = generateOrderNumber({ year: 2026 });
      expect(num).toMatch(/^26\d{8}$/);
      expect(isValidOrderNumber(num)).toBe(true);
      expect(OrderNumberSchema.safeParse(num).success).toBe(true);
      generated.add(num);
    }
    expect(generated.size).toBe(200);
  });

  it('supports default year and validates both 10-digit numeric and legacy TR-YY-XXXXXX formats', () => {
    const defaultNum = generateOrderNumber();
    expect(defaultNum).toMatch(/^\d{10}$/);
    expect(isValidOrderNumber(defaultNum)).toBe(true);

    // Legacy Crockford Base32 order numbers remain valid & searchable
    expect(isValidOrderNumber('TR-26-TJX1X0')).toBe(true);
    expect(isValidOrderNumber('TR-26-K7M9P2X')).toBe(true);
    expect(OrderNumberSchema.safeParse('TR-26-TJX1X0').success).toBe(true);
    expect(OrderNumberSchema.safeParse('2648192045').success).toBe(true);
  });

  it('rejects invalid year or malformed order numbers', () => {
    expect(() => generateOrderNumber({ year: 1999 })).toThrow(RangeError);
    expect(() => generateOrderNumber({ year: 2100 })).toThrow(RangeError);

    expect(isValidOrderNumber('264819204')).toBe(false); // 9 digits
    expect(isValidOrderNumber('26481920451')).toBe(false); // 11 digits
    expect(isValidOrderNumber('TR-26-IIIIII')).toBe(false);
    expect(isValidOrderNumber('TR-26-12345')).toBe(false);
    expect(isValidOrderNumber(null)).toBe(false);
    expect(OrderNumberSchema.safeParse('INVALID').success).toBe(false);
  });
});
