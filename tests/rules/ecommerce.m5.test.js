import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleSubmitB2BQuote } from '../../functions/ecommerce/submitB2BQuote.js';

const PROJECT_ID = 'demo-triya-designs';
let db;

async function clearCollections() {
  for (const name of ['quotes', 'rate_limits', 'metadata']) {
    const snap = await db.collection(name).get();
    await Promise.all(snap.docs.map((d) => d.ref.delete()));
  }
}

describe('Milestone 5B Prep: submitB2BQuote (Firestore Emulator)', () => {
  beforeAll(() => {
    if (getApps().length === 0) {
      initializeApp({ projectId: PROJECT_ID });
    }
    db = getFirestore();
  });

  beforeEach(async () => {
    await clearCollections();
  });

  it('persists valid B2B quote with trusted triya-designs Storage URL and dispatches FCM alert', async () => {
    await db.collection('metadata').doc('admin_devices').set({ tokens: ['fcm-b2b-1'] });
    const sendFcm = vi.fn(async () => ({}));

    const res = await handleSubmitB2BQuote({
      body: {
        companyName: 'Acme Events LLC',
        contactName: 'Jordan Lee',
        email: 'jordan@acme.example',
        productType: 'Custom Logo Confetti',
        quantity: '500 pieces',
        uploadedFiles: [
          {
            name: 'logo.svg',
            storageUrl:
              'https://firebasestorage.googleapis.com/v0/b/triya-designs.appspot.com/o/quotes%2Flogo.svg',
          },
        ],
      },
      clientIp: '10.0.1.1',
      db,
      sendFcm,
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.fcmSentCount).toBe(1);
    expect(sendFcm).toHaveBeenCalledTimes(1);

    const saved = await db.collection('quotes').doc(res.body.quoteId).get();
    expect(saved.exists).toBe(true);
    expect(saved.data().companyName).toBe('Acme Events LLC');
  });

  it('rejects untrusted external storageUrl injection with HTTP 400', async () => {
    const res = await handleSubmitB2BQuote({
      body: {
        companyName: 'Evil Corp',
        contactName: 'Mallory',
        email: 'mallory@evil.example',
        productType: 'Custom Logo Confetti',
        quantity: '100 pieces',
        uploadedFiles: [
          {
            name: 'payload.html',
            storageUrl: 'https://evil.example.com/phishing.html',
          },
        ],
      },
      clientIp: '10.0.1.2',
      db,
    });

    expect(res.statusCode).toBe(400);
  });
});
