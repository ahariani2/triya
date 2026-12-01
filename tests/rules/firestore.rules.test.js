import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-triya-designs';
const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');

let testEnv;

function getUnauthDb() {
  return testEnv.unauthenticatedContext().firestore();
}

function getNonAdminDb() {
  return testEnv
    .authenticatedContext('user-regular', {
      email: 'shopper@example.com',
      email_verified: true,
    })
    .firestore();
}

function getUnverifiedAdminDb() {
  return testEnv
    .authenticatedContext('user-unverified-admin', {
      email: 'trisha@triyadesigns.com',
      email_verified: false,
      admin: true,
    })
    .firestore();
}

function getVerifiedAdminDb() {
  return testEnv
    .authenticatedContext('user-verified-admin', {
      email: 'trisha@triyadesigns.com',
      email_verified: true,
      admin: true,
    })
    .firestore();
}

describe('Firestore Security Rules (TDD v2.1 §5.1)', () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules: readFileSync(RULES_PATH, 'utf8'),
      },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'products', 'TR-CONF-NAME'), {
        sku: 'TR-CONF-NAME',
        title: 'Custom Name Confetti',
        active: true,
      });
      await setDoc(doc(db, 'products', 'TR-HIDDEN-SKU'), {
        sku: 'TR-HIDDEN-SKU',
        title: 'Archived Draft Item',
        active: false,
      });
      await setDoc(doc(db, 'orders', 'ord_1'), {
        orderId: 'ord_1',
        orderNumber: 'TR-26-K7M9P2',
        paymentStatus: 'PAID',
      });
      await setDoc(doc(db, 'customers', 'hmac_abc'), {
        emailHmac: 'hmac_abc',
        orderCount: 1,
      });
      await setDoc(doc(db, 'customers', 'hmac_abc', 'notes', 'note_1'), {
        text: 'VIP customer',
      });
      await setDoc(doc(db, 'support_tickets', 'tkt_1'), {
        ticketId: 'tkt_1',
        message: 'Help needed',
      });
      await setDoc(doc(db, 'checkout_intents', 'int_1'), {
        intentId: 'int_1',
        status: 'OPEN',
      });
      await setDoc(doc(db, 'processed_stripe_events', 'evt_1'), {
        eventId: 'evt_1',
      });
      await setDoc(doc(db, 'rate_limits', 'rl_1'), {
        count: 1,
      });
      await setDoc(doc(db, 'metadata', 'admin_devices'), {
        tokens: ['fcm-token-1'],
      });
      await setDoc(doc(db, 'quotes', 'q_existing'), {
        company: 'Acme Corp',
      });
      await setDoc(doc(db, 'mail', 'm_existing'), {
        to: 'admin@example.com',
      });
    });
  });

  afterAll(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  describe('products/{sku}', () => {
    it('allows anyone to read active products, but blocks inactive products for non-admins', async () => {
      await assertSucceeds(getDoc(doc(getUnauthDb(), 'products', 'TR-CONF-NAME')));
      await assertSucceeds(getDoc(doc(getNonAdminDb(), 'products', 'TR-CONF-NAME')));

      await assertFails(getDoc(doc(getUnauthDb(), 'products', 'TR-HIDDEN-SKU')));
      await assertFails(getDoc(doc(getNonAdminDb(), 'products', 'TR-HIDDEN-SKU')));
      await assertFails(getDoc(doc(getUnverifiedAdminDb(), 'products', 'TR-HIDDEN-SKU')));

      await assertSucceeds(getDoc(doc(getVerifiedAdminDb(), 'products', 'TR-HIDDEN-SKU')));
    });

    it('allows only verified admins to write products and enforces schema guard', async () => {
      const validPayload = {
        sku: 'TR-NEW-ITEM',
        title: 'New Confetti Pack',
        active: true,
      };

      await assertFails(setDoc(doc(getUnauthDb(), 'products', 'TR-NEW-ITEM'), validPayload));
      await assertFails(setDoc(doc(getNonAdminDb(), 'products', 'TR-NEW-ITEM'), validPayload));
      await assertFails(setDoc(doc(getUnverifiedAdminDb(), 'products', 'TR-NEW-ITEM'), validPayload));

      // Verified admin with valid schema succeeds
      await assertSucceeds(
        setDoc(doc(getVerifiedAdminDb(), 'products', 'TR-NEW-ITEM'), validPayload)
      );

      // Verified admin with mismatched SKU or missing title/active fails schema guard
      await assertFails(
        setDoc(doc(getVerifiedAdminDb(), 'products', 'TR-BAD-SKU'), {
          sku: 'WRONG-SKU',
          title: 'Mismatch',
          active: true,
        })
      );
      await assertFails(
        setDoc(doc(getVerifiedAdminDb(), 'products', 'TR-NO-TITLE'), {
          sku: 'TR-NO-TITLE',
          active: true,
        })
      );
      await assertFails(
        setDoc(doc(getVerifiedAdminDb(), 'products', 'TR-BAD-ACTIVE'), {
          sku: 'TR-BAD-ACTIVE',
          title: 'Bad active type',
          active: 'yes',
        })
      );
    });
  });

  describe('orders/{orderId}', () => {
    it('allows read only for verified admins and denies all client writes', async () => {
      await assertFails(getDoc(doc(getUnauthDb(), 'orders', 'ord_1')));
      await assertFails(getDoc(doc(getNonAdminDb(), 'orders', 'ord_1')));
      await assertFails(getDoc(doc(getUnverifiedAdminDb(), 'orders', 'ord_1')));
      await assertSucceeds(getDoc(doc(getVerifiedAdminDb(), 'orders', 'ord_1')));

      await assertFails(setDoc(doc(getVerifiedAdminDb(), 'orders', 'ord_2'), { orderId: 'ord_2' }));
      await assertFails(updateDoc(doc(getVerifiedAdminDb(), 'orders', 'ord_1'), { paymentStatus: 'REFUNDED' }));
      await assertFails(deleteDoc(doc(getVerifiedAdminDb(), 'orders', 'ord_1')));
    });
  });

  describe('customers/{emailHmac} and subcollections', () => {
    it('allows read only for verified admins and denies all client writes', async () => {
      await assertFails(getDoc(doc(getUnauthDb(), 'customers', 'hmac_abc')));
      await assertFails(getDoc(doc(getNonAdminDb(), 'customers', 'hmac_abc')));
      await assertFails(getDoc(doc(getUnverifiedAdminDb(), 'customers', 'hmac_abc')));
      await assertSucceeds(getDoc(doc(getVerifiedAdminDb(), 'customers', 'hmac_abc')));
      await assertSucceeds(getDoc(doc(getVerifiedAdminDb(), 'customers', 'hmac_abc', 'notes', 'note_1')));

      await assertFails(setDoc(doc(getVerifiedAdminDb(), 'customers', 'hmac_abc'), { orderCount: 99 }));
      await assertFails(
        setDoc(doc(getVerifiedAdminDb(), 'customers', 'hmac_abc', 'notes', 'note_2'), { text: 'x' })
      );
    });
  });

  describe('support_tickets/{id}', () => {
    it('allows read only for verified admins and denies all client writes', async () => {
      await assertFails(getDoc(doc(getUnauthDb(), 'support_tickets', 'tkt_1')));
      await assertFails(getDoc(doc(getNonAdminDb(), 'support_tickets', 'tkt_1')));
      await assertFails(getDoc(doc(getUnverifiedAdminDb(), 'support_tickets', 'tkt_1')));
      await assertSucceeds(getDoc(doc(getVerifiedAdminDb(), 'support_tickets', 'tkt_1')));

      await assertFails(setDoc(doc(getUnauthDb(), 'support_tickets', 'tkt_2'), { message: 'hi' }));
      await assertFails(setDoc(doc(getVerifiedAdminDb(), 'support_tickets', 'tkt_2'), { message: 'hi' }));
    });
  });

  describe('server-only collections (checkout_intents, processed_stripe_events, rate_limits, mail)', () => {
    it('denies all reads and writes even for verified admins', async () => {
      for (const [col, id] of [
        ['checkout_intents', 'int_1'],
        ['processed_stripe_events', 'evt_1'],
        ['rate_limits', 'rl_1'],
        ['mail', 'm_existing'],
      ]) {
        await assertFails(getDoc(doc(getUnauthDb(), col, id)));
        await assertFails(getDoc(doc(getVerifiedAdminDb(), col, id)));
        await assertFails(setDoc(doc(getUnauthDb(), col, 'new_doc'), { x: 1 }));
        await assertFails(setDoc(doc(getVerifiedAdminDb(), col, 'new_doc'), { x: 1 }));
      }
    });
  });

  describe('metadata/admin_devices', () => {
    it('allows read and write only for verified admins', async () => {
      await assertFails(getDoc(doc(getUnauthDb(), 'metadata', 'admin_devices')));
      await assertFails(getDoc(doc(getNonAdminDb(), 'metadata', 'admin_devices')));
      await assertFails(getDoc(doc(getUnverifiedAdminDb(), 'metadata', 'admin_devices')));

      await assertSucceeds(getDoc(doc(getVerifiedAdminDb(), 'metadata', 'admin_devices')));
      await assertSucceeds(
        setDoc(doc(getVerifiedAdminDb(), 'metadata', 'admin_devices'), { tokens: ['tok-2'] })
      );

      await assertFails(
        setDoc(doc(getUnverifiedAdminDb(), 'metadata', 'admin_devices'), { tokens: ['bad'] })
      );
    });
  });

  describe('legacy B2B quotes/{document} (preserved until M5B)', () => {
    it('allows public create and denies read/update/delete', async () => {
      await assertSucceeds(
        setDoc(doc(getUnauthDb(), 'quotes', 'q_new'), {
          company: 'New Lead LLC',
          email: 'lead@example.com',
        })
      );

      await assertFails(getDoc(doc(getUnauthDb(), 'quotes', 'q_existing')));
      await assertFails(getDoc(doc(getVerifiedAdminDb(), 'quotes', 'q_existing')));
      await assertFails(updateDoc(doc(getUnauthDb(), 'quotes', 'q_existing'), { company: 'Hack' }));
      await assertFails(deleteDoc(doc(getUnauthDb(), 'quotes', 'q_existing')));
    });
  });
});
