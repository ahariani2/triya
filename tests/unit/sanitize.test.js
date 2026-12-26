import { describe, expect, it } from 'vitest';
import { ShippingCarrier } from '../../shared/schemas/enums.js';
import { SupportDiagnosticsSchema } from '../../shared/schemas/order.js';
import {
  buildTrackingUrl,
  escapeHtml,
  formatCsvRow,
  neutralizeCsvCell,
  scrubPiiText,
  scrubSupportDiagnostics,
} from '../../shared/utils/sanitize.js';

describe('shared/utils/sanitize', () => {
  it('HTML-escapes XSS payloads and handles null/undefined', () => {
    expect(escapeHtml(`<script>alert("x" & 'y')</script>`)).toBe(
      '&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;'
    );
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });

  it('neutralizes CSV formula injection prefixes', () => {
    expect(neutralizeCsvCell('=CMD|\' /C calc\'!A0')).toBe("'=CMD|' /C calc'!A0");
    expect(neutralizeCsvCell('+1+2')).toBe("'+1+2");
    expect(neutralizeCsvCell('-1+2')).toBe("'-1+2");
    expect(neutralizeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
    expect(neutralizeCsvCell('\tcmd')).toBe("'\tcmd");
    expect(neutralizeCsvCell('\rcmd')).toBe("'\rcmd");
    expect(neutralizeCsvCell('Normal Name')).toBe('Normal Name');
    expect(neutralizeCsvCell(null)).toBe('');
  });

  it('formats CSV rows with RFC-4180 quoting and formula neutralization', () => {
    expect(formatCsvRow(['TR-26-K7M9P2', '=1+1', 'Hello, "World"'])).toBe(
      'TR-26-K7M9P2,\'=1+1,"Hello, ""World"""'
    );
    expect(() => formatCsvRow('not-an-array')).toThrow(TypeError);
  });

  it('scrubs emails, phone numbers, and query strings from diagnostics', () => {
    expect(scrubPiiText(null)).toBe('');
    expect(
      scrubPiiText('Failed for user.name@example.com (512-555-0199) at /order/success?session_id=cs_123')
    ).toBe('Failed for [REDACTED_EMAIL] ([REDACTED_PHONE]) at /order/success');

    const scrubbed = scrubSupportDiagnostics({
      route: '/order/success?session_id=cs_secret#top',
      screenContext: 'Receipt for a@b.com',
      supportTopic: 'tracking',
      orderNumber: '2648192045',
      recentErrors: [
        'Error: call +1 (415) 555-9999 or help@foo.com at https://x.test/a?token=1',
        '',
      ],
      userAgent: 'Mozilla/5.0',
      viewport: '1280x800',
      appVersion: '1.0.0',
      ignoredSecretField: 'should-not-pass',
    });

    expect(scrubbed).toEqual({
      route: '/order/success',
      screenContext: 'Receipt for [REDACTED_EMAIL]',
      supportTopic: 'tracking',
      orderNumber: '2648192045',
      recentErrors: ['Error: call [REDACTED_PHONE] or [REDACTED_EMAIL] at https://x.test/a'],
      userAgent: 'Mozilla/5.0',
      viewport: '1280x800',
      appVersion: '1.0.0',
    });
    expect(SupportDiagnosticsSchema.safeParse(scrubbed).success).toBe(true);
    expect(scrubSupportDiagnostics(null)).toEqual({});
  });

  it('builds server-side carrier tracking URLs from strict allowlist', () => {
    expect(buildTrackingUrl(ShippingCarrier.USPS, ' 9400111899223847561209 ')).toBe(
      'https://tools.usps.com/go/TrackConfirmAction?tLabels=9400111899223847561209'
    );
    expect(buildTrackingUrl(ShippingCarrier.UPS, '1Z999AA10123456784')).toBe(
      'https://www.ups.com/track?tracknum=1Z999AA10123456784'
    );
    expect(buildTrackingUrl(ShippingCarrier.FEDEX, '123456789012')).toBe(
      'https://www.fedex.com/fedextrack/?trknbr=123456789012'
    );
    expect(buildTrackingUrl(ShippingCarrier.DHL, 'JD014600006753821')).toBe(
      'https://www.dhl.com/us-en/home/tracking.html?tracking-id=JD014600006753821'
    );
    expect(buildTrackingUrl(ShippingCarrier.OTHER, 'CUSTOM-12345')).toBeNull();

    expect(() => buildTrackingUrl(ShippingCarrier.USPS, '1234')).toThrow(RangeError);
    expect(() => buildTrackingUrl('EVIL_CARRIER', '123456')).toThrow(RangeError);
  });
});
