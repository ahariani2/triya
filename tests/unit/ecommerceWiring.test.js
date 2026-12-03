import { describe, expect, it, vi } from 'vitest';
import { createResendSender, RESEND_API_URL } from '../../functions/ecommerce/resendClient.js';
import {
  createCheckoutSession,
  getOrderSummary,
  lookupOrder,
  submitSupportIssue,
} from '../../src/services/ecommerceApi.js';

describe('Resend client & frontend ecommerceApi wiring', () => {
  it('createResendSender returns null when API key is missing and forwards Idempotency-Key HTTP header when configured', async () => {
    expect(createResendSender('')).toBeNull();
    expect(createResendSender(undefined)).toBeNull();

    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ id: 'email_123' }),
    }));

    const sendEmail = createResendSender('re_test_key', fetchMock);
    const result = await sendEmail({
      from: 'Triya Designs <orders@triyadesigns.com>',
      reply_to: 'support@triyadesigns.com',
      to: 'buyer@example.com',
      subject: 'Order Confirmed',
      headers: { 'Idempotency-Key': 'order_confirm_ord_1' },
      html: '<p>Confirmed</p>',
    });

    expect(result).toEqual({ id: 'email_123' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(RESEND_API_URL);
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer re_test_key');
    expect(init.headers['Idempotency-Key']).toBe('order_confirm_ord_1');
    const parsedBody = JSON.parse(init.body);
    expect(parsedBody.headers).toBeUndefined();
  });

  it('ecommerceApi calls /api/* endpoints and defaults null variantId to "default"', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (url.includes('createCheckoutSession')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            intentId: 'int_1',
            stripeSessionId: 'cs_1',
            checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_1',
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true }),
      };
    });

    const checkout = await createCheckoutSession({
      items: [
        { sku: 'TR-CONF-GRAD', variantId: null, quantity: 2, personalizationNote: '' },
        { sku: 'TR-CONF-NAME', variantId: 'pack-50', quantity: 1, personalizationNote: 'Maya' },
      ],
      fetchImpl: fetchMock,
    });
    expect(checkout.checkoutUrl).toContain('checkout.stripe.com');

    const [, checkoutInit] = fetchMock.mock.calls[0];
    expect(JSON.parse(checkoutInit.body)).toEqual({
      items: [
        { sku: 'TR-CONF-GRAD', variantId: 'default', quantity: 2 },
        { sku: 'TR-CONF-NAME', variantId: 'pack-50', quantity: 1, personalizationNote: 'Maya' },
      ],
    });

    await getOrderSummary('cs_test_123', fetchMock);
    expect(fetchMock.mock.calls[1][0]).toBe('/api/getOrderSummary?session_id=cs_test_123');

    await lookupOrder({ orderNumber: 'TR-26-ABC123', email: 'a@example.com' }, fetchMock);
    expect(fetchMock.mock.calls[2][0]).toBe('/api/lookupOrder');

    await submitSupportIssue(
      { email: 'a@example.com', message: 'Help', diagnostics: { screenContext: 'Storefront' } },
      fetchMock
    );
    expect(fetchMock.mock.calls[3][0]).toBe('/api/submitSupportIssue');
  });
});
