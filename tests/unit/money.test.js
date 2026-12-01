import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FREE_SHIPPING_THRESHOLD_CENTS,
  DEFAULT_SHIPPING_RATE_CENTS,
  calculateFreeShippingRemainingCents,
  calculatePerUnitCost,
  calculateShippingCents,
  calculateSubtotalCents,
  formatCurrencyCents,
} from '../../shared/utils/money.js';

describe('shared/utils/money', () => {
  it('computes integer-cent subtotals from unitPriceCents*quantity or lineTotalCents', () => {
    expect(calculateSubtotalCents([])).toBe(0);
    expect(
      calculateSubtotalCents([
        { unitPriceCents: 1450, quantity: 2 },
        { lineTotalCents: 1199 },
      ])
    ).toBe(4099);
  });

  it('throws on invalid subtotal inputs', () => {
    expect(() => calculateSubtotalCents('bad')).toThrow(TypeError);
    expect(() => calculateSubtotalCents([null])).toThrow(TypeError);
    expect(() => calculateSubtotalCents([{}])).toThrow(TypeError);
    expect(() => calculateSubtotalCents([{ unitPriceCents: -1, quantity: 1 }])).toThrow(RangeError);
    expect(() => calculateSubtotalCents([{ unitPriceCents: 10.5, quantity: 1 }])).toThrow(RangeError);
  });

  it('enforces default free-shipping boundary ($34.99 pays $4.99; $35.00 pays $0)', () => {
    expect(DEFAULT_SHIPPING_RATE_CENTS).toBe(499);
    expect(DEFAULT_FREE_SHIPPING_THRESHOLD_CENTS).toBe(3500);

    expect(calculateShippingCents(0)).toBe(0);
    expect(calculateShippingCents(1)).toBe(499);
    expect(calculateShippingCents(3499)).toBe(499);
    expect(calculateShippingCents(3500)).toBe(0);
    expect(calculateShippingCents(5000)).toBe(0);
  });

  it('supports custom shipping rate and threshold', () => {
    expect(
      calculateShippingCents(4999, {
        flatRateCents: 599,
        freeShippingThresholdCents: 5000,
      })
    ).toBe(599);
    expect(
      calculateShippingCents(5000, {
        flatRateCents: 599,
        freeShippingThresholdCents: 5000,
      })
    ).toBe(0);
  });

  it('computes remaining cents to free shipping', () => {
    expect(calculateFreeShippingRemainingCents(0)).toBe(3500);
    expect(calculateFreeShippingRemainingCents(3499)).toBe(1);
    expect(calculateFreeShippingRemainingCents(3500)).toBe(0);
    expect(calculateFreeShippingRemainingCents(9999)).toBe(0);
  });

  it('computes per-unit cost from structured unitQuantity', () => {
    const result = calculatePerUnitCost(2100, { count: 100, unit: 'pieces' });
    expect(result).toEqual({
      perUnitCentsExact: 21,
      perUnitCentsRounded: 21,
      unit: 'pieces',
      formatted: '$0.21 / pieces',
    });

    expect(() => calculatePerUnitCost(2100, null)).toThrow(RangeError);
    expect(() => calculatePerUnitCost(2100, { count: 0, unit: 'pieces' })).toThrow(RangeError);
    expect(() => calculatePerUnitCost(2100, { count: 10, unit: '  ' })).toThrow(RangeError);
  });

  it('formats integer USD cents cleanly including zero and negatives', () => {
    expect(formatCurrencyCents(0)).toBe('$0.00');
    expect(formatCurrencyCents(499)).toBe('$4.99');
    expect(formatCurrencyCents(3500)).toBe('$35.00');
    expect(formatCurrencyCents(-125)).toBe('-$1.25');

    expect(() => formatCurrencyCents(12.34)).toThrow(RangeError);
    expect(() => formatCurrencyCents(100, 'EUR')).toThrow(RangeError);
  });
});
