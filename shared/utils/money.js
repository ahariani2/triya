/**
 * Pure integer-cent monetary calculations (TDD v2.1 §1.2 & Task 2).
 * All inputs and outputs are USD integer cents unless explicitly labeled otherwise.
 */

export const DEFAULT_SHIPPING_RATE_CENTS = 499; // $4.99
export const DEFAULT_FREE_SHIPPING_THRESHOLD_CENTS = 3500; // $35.00

function assertNonNegativeInteger(value, fieldName) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a non-negative integer`);
  }
}

/**
 * Compute integer-cent subtotal from line items.
 * Each item must provide integer `unitPriceCents >= 0` and integer `quantity >= 0`
 * (or precomputed `lineTotalCents`).
 */
export function calculateSubtotalCents(items) {
  if (!Array.isArray(items)) {
    throw new TypeError('items must be an array');
  }

  let subtotal = 0;
  for (const item of items) {
    if (!item || typeof item !== 'object') {
      throw new TypeError('Each line item must be an object');
    }
    if (typeof item.unitPriceCents === 'number' && typeof item.quantity === 'number') {
      assertNonNegativeInteger(item.unitPriceCents, 'unitPriceCents');
      assertNonNegativeInteger(item.quantity, 'quantity');
      subtotal += item.unitPriceCents * item.quantity;
    } else if (typeof item.lineTotalCents === 'number') {
      assertNonNegativeInteger(item.lineTotalCents, 'lineTotalCents');
      subtotal += item.lineTotalCents;
    } else {
      throw new TypeError('Line item must provide (unitPriceCents & quantity) or lineTotalCents');
    }
  }
  return subtotal;
}

/**
 * Compute US shipping cost in integer cents.
 * Default policy: $4.99 under $35.00, $0 at >= $35.00 (or $0 on empty cart).
 */
export function calculateShippingCents(
  subtotalCents,
  {
    flatRateCents = DEFAULT_SHIPPING_RATE_CENTS,
    freeShippingThresholdCents = DEFAULT_FREE_SHIPPING_THRESHOLD_CENTS,
  } = {}
) {
  assertNonNegativeInteger(subtotalCents, 'subtotalCents');
  assertNonNegativeInteger(flatRateCents, 'flatRateCents');
  assertNonNegativeInteger(freeShippingThresholdCents, 'freeShippingThresholdCents');

  if (subtotalCents === 0) {
    return 0;
  }
  return subtotalCents >= freeShippingThresholdCents ? 0 : flatRateCents;
}

/**
 * Compute remaining integer cents needed to unlock free shipping.
 */
export function calculateFreeShippingRemainingCents(
  subtotalCents,
  freeShippingThresholdCents = DEFAULT_FREE_SHIPPING_THRESHOLD_CENTS
) {
  assertNonNegativeInteger(subtotalCents, 'subtotalCents');
  assertNonNegativeInteger(freeShippingThresholdCents, 'freeShippingThresholdCents');

  return Math.max(0, freeShippingThresholdCents - subtotalCents);
}

/**
 * Compute per-unit cost from a variant's `priceCents` and structured `unitQuantity`.
 * Example: 2100 cents for { count: 100, unit: "pieces" } -> 21 cents/piece ("$0.21 / piece").
 */
export function calculatePerUnitCost(priceCents, unitQuantity) {
  assertNonNegativeInteger(priceCents, 'priceCents');
  if (
    !unitQuantity ||
    typeof unitQuantity !== 'object' ||
    typeof unitQuantity.count !== 'number' ||
    !Number.isFinite(unitQuantity.count) ||
    unitQuantity.count <= 0 ||
    typeof unitQuantity.unit !== 'string' ||
    !unitQuantity.unit.trim()
  ) {
    throw new RangeError('unitQuantity must have a positive finite count and non-empty unit');
  }

  const perUnitCentsExact = priceCents / unitQuantity.count;
  const perUnitCentsRounded = Math.round(perUnitCentsExact);
  const unit = unitQuantity.unit.trim();

  return {
    perUnitCentsExact,
    perUnitCentsRounded,
    unit,
    formatted: `${formatCurrencyCents(perUnitCentsRounded)} / ${unit}`,
  };
}

/**
 * Format integer USD cents as a display currency string (e.g. 3499 -> "$34.99", -500 -> "-$5.00").
 */
export function formatCurrencyCents(cents, currency = 'USD') {
  if (typeof cents !== 'number' || !Number.isInteger(cents)) {
    throw new RangeError('cents must be an integer');
  }
  if (currency !== 'USD') {
    throw new RangeError(`Unsupported currency: ${currency}`);
  }
  const sign = cents < 0 ? '-' : '';
  const absDollars = (Math.abs(cents) / 100).toFixed(2);
  return `${sign}$${absDollars}`;
}
