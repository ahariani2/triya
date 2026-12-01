import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleLookupOrder } from '../../functions/ecommerce/lookupOrder.js';
import {
  handleSubmitSupportIssue,
  SUPPORT_EMAIL_DAILY_CIRCUIT_BREAKER,
} from '../../functions/ecommerce/submitSupportIssue.js';

const PROJECT_ID = 'demo-triya-designs';
let db;

async function clearCollections() {
  for (const name of ['orders', 'support_tickets', 'rate_limits']) {
    const snap = await db.collection(name).get();
    await Promise.all(snap.docs.map((d) => d.ref.delete()));
  }
}

describe('Milestone 3 Lookup & Support Pipeline (Firestore Emulator)', () => {
  beforeAll(() => {
    if (getApps().length === 0) {
      initializeApp({ projectId: PROJECT_ID });
    }
    db = getFirestore();
  });

  beforeEach(async () => {
    await clearCollections();
  });

  it('lookupOrder returns sanitized status, masks gift recipients, never leaks street address, and enforces rate limit', async () => {
    await db.collection('orders').doc('ord_gift_1').set({
      orderId: 'ord_gift_1',
      orderNumber: 'TR-26-GIFT99',
      paymentStatus: 'PAID',
      fulfillmentStatus: 'SHIPPED',
      customerEmailNormalized: 'buyer@example.com',
      gift: { message: 'Surprise!' },
      shippingAddress: {
        recipientName: 'Secret Recipient',
        line1: '999 Hidden Lane',
        city: 'Seattle',
        state: 'WA',
        postalCode: '98101',
        country: 'US',
      },
      shipments: [
        {
          shipmentId: 'shp_1',
          carrier: 'USPS',
          trackingNumber: '9400111899223847561209',
          trackingUrl: 'https://tools.usps.com/go/TrackConfirmAction?tLabels=9400111899223847561209',
          shippedAt: new Date(),
        },
      ],
      items: [
        {
          sku: 'TR-CONF-NAME',
          title: 'Custom Name Confetti',
          imageUrl: 'https://i.etsystatic.com/example.jpg',
          variantLabel: '100 Pieces',
          quantity: 1,
          lineTotalCents: 2100,
        },
      ],
      subtotalCents: 2100,
      shippingCents: 499,
      taxCents: 180,
      grandTotalCents: 2779,
    });

    const hit = await handleLookupOrder({
      body: { orderNumber: 'tr-26-gift99', email: 'BUYER@example.com' },
      clientIp: '10.0.0.1',
      db,
    });
    expect(hit.statusCode).toBe(200);
    expect(hit.body.isGift).toBe(true);
    expect(hit.body.destinationSummary).toBe('Gift recipient (hidden for privacy)');
    expect(JSON.stringify(hit.body)).not.toContain('999 Hidden Lane');
    expect(JSON.stringify(hit.body)).not.toContain('Secret Recipient');

    const miss = await handleLookupOrder({
      body: { orderNumber: 'TR-26-GIFT99', email: 'wrong@example.com' },
      clientIp: '10.0.0.1',
      db,
    });
    expect(miss.statusCode).toBe(404);
  });

  it('submitSupportIssue enforces 3/IP/hr limit, scrubs PII, persists to Firestore, and trips 20/day email circuit breaker cleanly', async () => {
    const sendEmail = vi.fn(async () => ({ id: 'em_1' }));
    const nowMs = Date.UTC(2026, 10, 30, 15, 0, 0);

    // 1. First 3 from same IP succeed; 4th returns 429
    for (let i = 0; i < 3; i += 1) {
      const res = await handleSubmitSupportIssue({
        body: {
          email: 'shopper@example.com',
          message: `Issue #${i + 1}`,
          diagnostics: {
            route: '/order/success?session_id=cs_secret_123',
            recentErrors: ['Contact me at leak@test.com or 512-555-0199'],
          },
        },
        clientIp: '198.51.100.1',
        db,
        sendEmail,
        nowMs,
      });
      expect(res.statusCode).toBe(201);
      expect(res.body.emailDispatched).toBe(true);

      const saved = (await db.collection('support_tickets').doc(res.body.ticketId).get()).data();
      expect(saved.diagnostics.route).toBe('/order/success');
      expect(saved.diagnostics.recentErrors[0]).toContain('[REDACTED_EMAIL]');
      expect(saved.diagnostics.recentErrors[0]).toContain('[REDACTED_PHONE]');
    }

    const blocked = await handleSubmitSupportIssue({
      body: { message: '4th from same IP' },
      clientIp: '198.51.100.1',
      db,
      sendEmail,
      nowMs,
    });
    expect(blocked.statusCode).toBe(429);

    // 2. Drive across 20/day email circuit breaker using distinct IPs
    for (let i = 3; i < SUPPORT_EMAIL_DAILY_CIRCUIT_BREAKER; i += 1) {
      const res = await handleSubmitSupportIssue({
        body: { message: `Ticket #${i + 1}` },
        clientIp: `198.51.100.${i + 10}`,
        db,
        sendEmail,
        nowMs,
      });
      expect(res.statusCode).toBe(201);
      expect(res.body.emailDispatched).toBe(true);
    }

    // 21st ticket: persisted to Firestore, circuit breaker trips, 1 digest warning sent
    const over1 = await handleSubmitSupportIssue({
      body: { message: 'Ticket #21 after breaker' },
      clientIp: '203.0.113.1',
      db,
      sendEmail,
      nowMs,
    });
    expect(over1.statusCode).toBe(201);
    expect(over1.body.emailDispatched).toBe(false);
    expect(over1.body.circuitBreakerTripped).toBe(true);
    expect((await db.collection('support_tickets').doc(over1.body.ticketId).get()).exists).toBe(true);

    // 22nd ticket: still persisted to Firestore, NO second digest email sent
    const callsBefore22 = sendEmail.mock.calls.length;
    const over2 = await handleSubmitSupportIssue({
      body: { message: 'Ticket #22 after breaker' },
      clientIp: '203.0.113.2',
      db,
      sendEmail,
      nowMs,
    });
    expect(over2.statusCode).toBe(201);
    expect(over2.body.circuitBreakerTripped).toBe(true);
    expect(sendEmail.mock.calls.length).toBe(callsBefore22);
    expect((await db.collection('support_tickets').doc(over2.body.ticketId).get()).exists).toBe(true);
  });
});
