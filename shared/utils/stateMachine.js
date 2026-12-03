import {
  FulfillmentStatus,
  PaymentStatus,
  ShippingCarrierSchema,
} from '../schemas/enums.js';

const TRACKING_NUMBER_PATTERN = /^[A-Za-z0-9-]{5,64}$/;

const ALLOWED_TRANSITIONS = Object.freeze({
  [FulfillmentStatus.NEW]: new Set([
    FulfillmentStatus.PACKED,
    FulfillmentStatus.SHIPPED,
    FulfillmentStatus.CANCELLED,
  ]),
  [FulfillmentStatus.PACKED]: new Set([
    FulfillmentStatus.SHIPPED,
    FulfillmentStatus.CANCELLED,
  ]),
  [FulfillmentStatus.SHIPPED]: new Set([FulfillmentStatus.DELIVERED]),
  [FulfillmentStatus.DELIVERED]: new Set(),
  [FulfillmentStatus.CANCELLED]: new Set(),
});

/**
 * Evaluate an order fulfillment state transition against TDD v2.1 §3 rules.
 * Returns `{ ok: true }` or `{ ok: false, statusCode: number, reason: string }`.
 */
export function validateFulfillmentTransition({
  paymentStatus,
  currentStatus,
  targetStatus,
  shipment = null,
  action = null,
}) {
  if (!ALLOWED_TRANSITIONS[currentStatus]) {
    return {
      ok: false,
      statusCode: 400,
      reason: `Unknown current fulfillment status: ${String(currentStatus)}`,
    };
  }

  if (!Object.values(FulfillmentStatus).includes(targetStatus)) {
    return {
      ok: false,
      statusCode: 400,
      reason: `Unknown target fulfillment status: ${String(targetStatus)}`,
    };
  }

  // Disputed orders are locked against packing or shipping (HTTP 409)
  if (
    paymentStatus === PaymentStatus.DISPUTED &&
    (targetStatus === FulfillmentStatus.PACKED || targetStatus === FulfillmentStatus.SHIPPED)
  ) {
    return {
      ok: false,
      statusCode: 409,
      reason: 'Disputed orders are locked and cannot be packed or shipped',
    };
  }

  if (currentStatus === FulfillmentStatus.CANCELLED) {
    return {
      ok: false,
      statusCode: 409,
      reason: 'Cancelled orders cannot transition to another fulfillment status',
    };
  }

  const isSplitShipment =
    action === 'ADD_SHIPMENT' &&
    currentStatus === FulfillmentStatus.SHIPPED &&
    targetStatus === FulfillmentStatus.SHIPPED;

  if (!isSplitShipment && !ALLOWED_TRANSITIONS[currentStatus].has(targetStatus)) {
    return {
      ok: false,
      statusCode: 409,
      reason: `Invalid transition from ${currentStatus} to ${targetStatus}`,
    };
  }

  if (targetStatus === FulfillmentStatus.SHIPPED) {
    if (!shipment || typeof shipment !== 'object') {
      return {
        ok: false,
        statusCode: 400,
        reason: 'Transition to SHIPPED requires carrier and trackingNumber',
      };
    }

    const carrierResult = ShippingCarrierSchema.safeParse(shipment.carrier);
    if (!carrierResult.success) {
      return {
        ok: false,
        statusCode: 400,
        reason: `Invalid shipping carrier: ${String(shipment.carrier)}`,
      };
    }

    const trimmedTracking =
      typeof shipment.trackingNumber === 'string' ? shipment.trackingNumber.trim() : '';
    if (!TRACKING_NUMBER_PATTERN.test(trimmedTracking)) {
      return {
        ok: false,
        statusCode: 400,
        reason: 'trackingNumber must be 5–64 trimmed alphanumeric/hyphen characters',
      };
    }
  }

  return { ok: true };
}

/**
 * Boolean convenience helper for transition checks.
 */
export function canTransitionFulfillment(params) {
  return validateFulfillmentTransition(params).ok;
}

/**
 * Throws an Error with `.statusCode` if the transition is rejected.
 */
export function assertValidFulfillmentTransition(params) {
  const result = validateFulfillmentTransition(params);
  if (!result.ok) {
    const err = new Error(result.reason);
    err.statusCode = result.statusCode;
    throw err;
  }
}
