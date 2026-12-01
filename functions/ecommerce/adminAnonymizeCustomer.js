import { z } from 'zod';
import { assertVerifiedAdmin } from './adminAuth.js';
import { computeEmailHmac } from './stripeWebhook.js';

const AnonymizeRequestSchema = z
  .object({
    email: z.string().trim().email(),
  })
  .strict();

/**
 * Pure, dependency-injected `adminAnonymizeCustomer` DSAR handler (TDD v2.1 §4 & Legal §6).
 * Scrubs PII (name, email, phone, street address, notes) across `orders`, `customers/{emailHmac}`
 * (+ `notes/` subcollection), and `support_tickets`, while preserving anonymized financial/tax totals.
 */
export async function handleAdminAnonymizeCustomer({
  authToken,
  body,
  hmacPepper,
  db,
  nowMs = Date.now(),
}) {
  const admin = assertVerifiedAdmin(authToken);
  const parsed = AnonymizeRequestSchema.safeParse(body);
  if (!parsed.success) {
    const err = new Error('Valid customer email is required');
    err.statusCode = 400;
    throw err;
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const emailHmac = computeEmailHmac(normalizedEmail, hmacPepper);
  const nowDate = new Date(nowMs);
  const redactedEmail = `redacted+${emailHmac.slice(0, 12)}@anonymized.invalid`;

  // 1. Scrub orders matching customerEmailNormalized (retain financial & tax totals)
  const ordersSnap = await db
    .collection('orders')
    .where('customerEmailNormalized', '==', normalizedEmail)
    .get();

  for (const docSnap of ordersSnap.docs) {
    const order = docSnap.data();
    await docSnap.ref.update({
      customerEmail: redactedEmail,
      customerEmailNormalized: redactedEmail,
      customerName: 'Redacted Customer',
      customerPhone: null,
      shippingAddress: {
        recipientName: 'Redacted',
        line1: 'Redacted',
        city: order.shippingAddress?.city || 'Redacted',
        state: order.shippingAddress?.state || 'US',
        postalCode: '00000',
        country: 'US',
      },
      items: (order.items || []).map((item) => {
        const { personalizationNote, ...rest } = item;
        return personalizationNote ? { ...rest, personalizationNote: '[REDACTED]' } : rest;
      }),
      anonymizedAt: nowDate,
      anonymizedBy: admin.email,
      updatedAt: nowDate,
    });
  }

  // 2. Scrub customers/{emailHmac} and delete notes/ subcollection
  const customerRef = db.collection('customers').doc(emailHmac);
  const customerSnap = await customerRef.get();
  let customerScrubbed = false;
  if (customerSnap.exists) {
    await customerRef.update({
      email: redactedEmail,
      emailNormalized: redactedEmail,
      name: 'Redacted Customer',
      phone: null,
      anonymized: true,
      updatedAt: nowDate,
    });
    customerScrubbed = true;
  }

  const notesSnap = await customerRef.collection('notes').get();
  await Promise.all(notesSnap.docs.map((d) => d.ref.delete()));

  // 3. Scrub support_tickets matching email
  const ticketsSnap = await db
    .collection('support_tickets')
    .where('email', '==', parsed.data.email)
    .get();
  for (const tSnap of ticketsSnap.docs) {
    await tSnap.ref.update({
      email: redactedEmail,
      message: '[REDACTED BY DSAR]',
      status: 'RESOLVED',
    });
  }

  return {
    statusCode: 200,
    body: {
      ok: true,
      ordersAnonymized: ordersSnap.size,
      customerScrubbed,
      notesDeleted: notesSnap.size,
      supportTicketsScrubbed: ticketsSnap.size,
    },
  };
}
