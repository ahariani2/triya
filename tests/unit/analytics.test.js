import { afterEach, describe, expect, it } from 'vitest';
import {
  hashTransactionId,
  isAnalyticsOptedOut,
  sanitizeAnalyticsUrl,
} from '../../src/utils/analytics';

describe('src/utils/analytics (GPC & privacy controls, TDD §5.2)', () => {
  const originalGpc = Object.getOwnPropertyDescriptor(navigator, 'globalPrivacyControl');

  afterEach(() => {
    if (originalGpc) {
      Object.defineProperty(navigator, 'globalPrivacyControl', originalGpc);
    } else {
      delete navigator.globalPrivacyControl;
    }
  });

  it('respects navigator.globalPrivacyControl when enabled', () => {
    Object.defineProperty(navigator, 'globalPrivacyControl', {
      value: true,
      configurable: true,
    });
    expect(isAnalyticsOptedOut()).toBe(true);

    Object.defineProperty(navigator, 'globalPrivacyControl', {
      value: false,
      configurable: true,
    });
    expect(isAnalyticsOptedOut()).toBe(false);
  });

  it('strips session_id, email, orderId, and orderNumber query params from relative and absolute URLs', () => {
    expect(sanitizeAnalyticsUrl('/order/success?session_id=cs_live_123&ref=stripe')).toBe(
      '/order/success?ref=stripe'
    );
    expect(
      sanitizeAnalyticsUrl(
        'https://triyadesigns.com/order/success?session_id=cs_123&email=a@b.com'
      )
    ).toBe('https://triyadesigns.com/order/success');
    expect(
      sanitizeAnalyticsUrl('/order/lookup?orderId=2648192045&orderNumber=TR-26-K7M9P2&tab=status')
    ).toBe('/order/lookup?tab=status');
  });

  it('hashes orderNumber into a one-way opaque transaction_id', async () => {
    const h1 = await hashTransactionId('TR-26-K7M9P2');
    const h2 = await hashTransactionId('TR-26-K7M9P2');
    expect(h1).toBe(h2);
    expect(h1).not.toContain('TR-26-K7M9P2');
    expect(h1.length).toBeGreaterThanOrEqual(11);
  });
});
