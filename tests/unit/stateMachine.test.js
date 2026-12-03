import { describe, expect, it } from 'vitest';
import {
  FulfillmentStatus,
  PaymentStatus,
  ShippingCarrier,
} from '../../shared/schemas/enums.js';
import {
  assertValidFulfillmentTransition,
  canTransitionFulfillment,
  validateFulfillmentTransition,
} from '../../shared/utils/stateMachine.js';

describe('shared/utils/stateMachine', () => {
  it('allows valid forward transitions and pre-ship cancellations', () => {
    expect(
      canTransitionFulfillment({
        paymentStatus: PaymentStatus.PAID,
        currentStatus: FulfillmentStatus.NEW,
        targetStatus: FulfillmentStatus.PACKED,
      })
    ).toBe(true);

    expect(
      canTransitionFulfillment({
        paymentStatus: PaymentStatus.PAID,
        currentStatus: FulfillmentStatus.NEW,
        targetStatus: FulfillmentStatus.SHIPPED,
        shipment: { carrier: ShippingCarrier.USPS, trackingNumber: '940011189922' },
      })
    ).toBe(true);

    expect(
      canTransitionFulfillment({
        paymentStatus: PaymentStatus.PAID,
        currentStatus: FulfillmentStatus.PACKED,
        targetStatus: FulfillmentStatus.SHIPPED,
        shipment: { carrier: ShippingCarrier.UPS, trackingNumber: '1Z999AA10123456784' },
      })
    ).toBe(true);

    expect(
      canTransitionFulfillment({
        paymentStatus: PaymentStatus.PAID,
        currentStatus: FulfillmentStatus.SHIPPED,
        targetStatus: FulfillmentStatus.DELIVERED,
      })
    ).toBe(true);

    expect(
      canTransitionFulfillment({
        paymentStatus: PaymentStatus.REFUNDED,
        currentStatus: FulfillmentStatus.NEW,
        targetStatus: FulfillmentStatus.CANCELLED,
      })
    ).toBe(true);

    expect(
      canTransitionFulfillment({
        paymentStatus: PaymentStatus.REFUNDED,
        currentStatus: FulfillmentStatus.PACKED,
        targetStatus: FulfillmentStatus.CANCELLED,
      })
    ).toBe(true);
  });

  it('blocks DISPUTED orders from packing or shipping with HTTP 409', () => {
    const packRes = validateFulfillmentTransition({
      paymentStatus: PaymentStatus.DISPUTED,
      currentStatus: FulfillmentStatus.NEW,
      targetStatus: FulfillmentStatus.PACKED,
    });
    expect(packRes.ok).toBe(false);
    expect(packRes.statusCode).toBe(409);

    const shipRes = validateFulfillmentTransition({
      paymentStatus: PaymentStatus.DISPUTED,
      currentStatus: FulfillmentStatus.PACKED,
      targetStatus: FulfillmentStatus.SHIPPED,
      shipment: { carrier: ShippingCarrier.USPS, trackingNumber: '940011189922' },
    });
    expect(shipRes.ok).toBe(false);
    expect(shipRes.statusCode).toBe(409);
  });

  it('blocks transitions out of CANCELLED or DELIVERED and invalid jumps', () => {
    const fromCancelled = validateFulfillmentTransition({
      paymentStatus: PaymentStatus.PAID,
      currentStatus: FulfillmentStatus.CANCELLED,
      targetStatus: FulfillmentStatus.PACKED,
    });
    expect(fromCancelled.ok).toBe(false);
    expect(fromCancelled.statusCode).toBe(409);

    const jumpToDelivered = validateFulfillmentTransition({
      paymentStatus: PaymentStatus.PAID,
      currentStatus: FulfillmentStatus.NEW,
      targetStatus: FulfillmentStatus.DELIVERED,
    });
    expect(jumpToDelivered.ok).toBe(false);
    expect(jumpToDelivered.statusCode).toBe(409);
  });

  it('requires valid carrier and 5-64 char trackingNumber when transitioning to SHIPPED', () => {
    expect(
      validateFulfillmentTransition({
        paymentStatus: PaymentStatus.PAID,
        currentStatus: FulfillmentStatus.PACKED,
        targetStatus: FulfillmentStatus.SHIPPED,
      }).statusCode
    ).toBe(400);

    expect(
      validateFulfillmentTransition({
        paymentStatus: PaymentStatus.PAID,
        currentStatus: FulfillmentStatus.PACKED,
        targetStatus: FulfillmentStatus.SHIPPED,
        shipment: { carrier: 'UNKNOWN', trackingNumber: '123456' },
      }).statusCode
    ).toBe(400);

    expect(
      validateFulfillmentTransition({
        paymentStatus: PaymentStatus.PAID,
        currentStatus: FulfillmentStatus.PACKED,
        targetStatus: FulfillmentStatus.SHIPPED,
        shipment: { carrier: ShippingCarrier.USPS, trackingNumber: '1234' },
      }).statusCode
    ).toBe(400);
  });

  it('rejects unknown statuses and throws with statusCode via assertValidFulfillmentTransition', () => {
    expect(
      validateFulfillmentTransition({
        paymentStatus: PaymentStatus.PAID,
        currentStatus: 'BOGUS',
        targetStatus: FulfillmentStatus.PACKED,
      }).statusCode
    ).toBe(400);

    expect(
      validateFulfillmentTransition({
        paymentStatus: PaymentStatus.PAID,
        currentStatus: FulfillmentStatus.NEW,
        targetStatus: 'BOGUS',
      }).statusCode
    ).toBe(400);

    expect(() =>
      assertValidFulfillmentTransition({
        paymentStatus: PaymentStatus.PAID,
        currentStatus: FulfillmentStatus.NEW,
        targetStatus: FulfillmentStatus.PACKED,
      })
    ).not.toThrow();

    try {
      assertValidFulfillmentTransition({
        paymentStatus: PaymentStatus.DISPUTED,
        currentStatus: FulfillmentStatus.NEW,
        targetStatus: FulfillmentStatus.PACKED,
      });
      throw new Error('Expected throw');
    } catch (err) {
      expect(err.statusCode).toBe(409);
    }
  });

  it('allows SHIPPED -> SHIPPED split shipment only when action is ADD_SHIPMENT and order is not DISPUTED', () => {
    expect(
      validateFulfillmentTransition({
        paymentStatus: PaymentStatus.PAID,
        currentStatus: FulfillmentStatus.SHIPPED,
        targetStatus: FulfillmentStatus.SHIPPED,
        action: 'ADD_SHIPMENT',
        shipment: { carrier: ShippingCarrier.UPS, trackingNumber: '1Z999AA10123456784' },
      })
    ).toEqual({ ok: true });

    const withoutAction = validateFulfillmentTransition({
      paymentStatus: PaymentStatus.PAID,
      currentStatus: FulfillmentStatus.SHIPPED,
      targetStatus: FulfillmentStatus.SHIPPED,
      shipment: { carrier: ShippingCarrier.UPS, trackingNumber: '1Z999AA10123456784' },
    });
    expect(withoutAction.ok).toBe(false);
    expect(withoutAction.statusCode).toBe(409);

    const disputedSplit = validateFulfillmentTransition({
      paymentStatus: PaymentStatus.DISPUTED,
      currentStatus: FulfillmentStatus.SHIPPED,
      targetStatus: FulfillmentStatus.SHIPPED,
      action: 'ADD_SHIPMENT',
      shipment: { carrier: ShippingCarrier.UPS, trackingNumber: '1Z999AA10123456784' },
    });
    expect(disputedSplit.ok).toBe(false);
    expect(disputedSplit.statusCode).toBe(409);
  });
});
