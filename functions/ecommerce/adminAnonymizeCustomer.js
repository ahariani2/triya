import { FieldValue } from 'firebase-admin/firestore';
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
 * Scrubs PII (name, email, phone, street address, gift message, notes, files) across `orders`,
 * `customers/{emailHmac}` (+ `notes/` and `files/` subcollections), and `support_tickets`,
 * while preserving anonymized financial/tax totals.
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

  const rawEmail = parsed.data.email.trim();
  const normalizedEmail = rawEmail.toLowerCase();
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
      customerPhone: FieldValue.delete(),
      shippingAddress: {
        recipientName: 'Redacted',
        line1: 'Redacted',
        city: order.shippingAddress?.city || 'Redacted',
        state: order.shippingAddress?.state || 'US',
        postalCode: '00000',
        country: 'US',
      },
      ...(order.gift
        ? {
            gift: {
              ...(order.gift.message ? { message: '[REDACTED]' } : {}),
            },
          }
        : {}),
      items: (order.items || []).map((item) => {
        const { personalizationNote, ...rest } = item;
        return personalizationNote ? { ...rest, personalizationNote: '[REDACTED]' } : rest;
      }),
      anonymizedAt: nowDate,
      anonymizedBy: admin.email,
      updatedAt: nowDate,
    });
  }

  // 2. Scrub customers/{emailHmac} and delete notes/ and files/ subcollections
  const customerRef = db.collection('customers').doc(emailHmac);
  const customerSnap = await customerRef.get();
  let customerScrubbed = false;
  if (customerSnap.exists) {
    await customerRef.update({
      email: redactedEmail,
      emailNormalized: redactedEmail,
      name: 'Redacted Customer',
      phone: FieldValue.delete(),
      anonymized: true,
      updatedAt: nowDate,
    });
    customerScrubbed = true;
  }

  const [notesSnap, filesSnap] = await Promise.all([
    customerRef.collection('notes').get(),
    customerRef.collection('files').get(),
  ]);
  await Promise.all([
    ...notesSnap.docs.map((d) => d.ref.delete()),
    ...filesSnap.docs.map((d) => d.ref.delete()),
  ]);

  // 3. Scrub support_tickets matching email case-insensitively (plus raw fallback for legacy docs)
  const ticketDocsById = new Map();
  const ticketQueries = [
    db.collection('support_tickets').where('emailNormalized', '==', normalizedEmail).get(),
    db.collection('support_tickets').where('email', '==', normalizedEmail).get(),
  ];
  if (rawEmail !== normalizedEmail) {
    ticketQueries.push(db.collection('support_tickets').where('email', '==', rawEmail).get());
  }
  const ticketSnaps = await Promise.all(ticketQueries);
  for (const snap of ticketSnaps) {
    for (const d of snap.docs) {
      ticketDocsById.set(d.id, d);
    }
  }

  for (const tSnap of ticketDocsById.values()) {
    await tSnap.ref.update({
      email: redactedEmail,
      emailNormalized: redactedEmail,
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
      filesDeleted: filesSnap.size,
      supportTicketsScrubbed: ticketDocsById.size,
    },
  };
}
