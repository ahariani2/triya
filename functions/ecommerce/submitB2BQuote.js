import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { checkAndIncrementRateLimit } from './rateLimit.js';

export const ALLOWED_STORAGE_BUCKET_PREFIXES = [
  'https://firebasestorage.googleapis.com/v0/b/triya-designs.appspot.com/',
  'https://firebasestorage.googleapis.com/v0/b/triya-designs.firebasestorage.app/',
];

function isTrustedTriyaStorageUrl(url) {
  if (typeof url !== 'string') return false;
  return ALLOWED_STORAGE_BUCKET_PREFIXES.some((prefix) => url.startsWith(prefix));
}

export const SubmitB2BQuoteRequestSchema = z
  .object({
    companyName: z.string().trim().min(1).max(160),
    contactName: z.string().trim().min(1).max(160),
    email: z.string().trim().email(),
    phone: z.string().trim().max(32).optional(),
    productType: z.string().trim().min(1).max(100),
    quantity: z.string().trim().min(1).max(60),
    eventDate: z.string().trim().max(40).optional(),
    notes: z.string().trim().max(2000).optional(),
    uploadedFiles: z
      .array(
        z
          .object({
            name: z.string().trim().min(1).max(200),
            storageUrl: z
              .string()
              .url()
              .refine(isTrustedTriyaStorageUrl, {
                message: 'storageUrl must belong to triya-designs Firebase Storage',
              }),
          })
          .strict()
      )
      .max(10)
      .default([]),
  })
  .strict();

/**
 * Pure, dependency-injected `submitB2BQuote` handler (TDD v2.1 §4 & §5.3).
 * Ready for Milestone 5B cutover; live `quotes/` rules remain untouched until M5B audit passes.
 */
export async function handleSubmitB2BQuote({
  body,
  clientIp = '0.0.0.0',
  db,
  sendFcm = null,
  nowMs = Date.now(),
}) {
  const rate = await checkAndIncrementRateLimit({
    db,
    namespace: 'b2b_quote_ip',
    key: clientIp,
    limit: 5,
    nowMs,
  });
  if (!rate.allowed) {
    return { statusCode: 429, body: { error: 'Too many quote requests. Please try again later.' } };
  }

  const parsed = SubmitB2BQuoteRequestSchema.safeParse(body);
  if (!parsed.success) {
    return {
      statusCode: 400,
      body: { error: 'Invalid B2B quote submission', details: parsed.error.issues },
    };
  }

  const quoteId = `q_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const nowDate = new Date(nowMs);

  const quoteDoc = {
    quoteId,
    ...parsed.data,
    status: 'NEW',
    createdAt: nowDate,
  };

  await db.collection('quotes').doc(quoteId).set(quoteDoc);

  let fcmSentCount = 0;
  if (typeof sendFcm === 'function') {
    const devicesSnap = await db.collection('metadata').doc('admin_devices').get();
    const rawTokens = devicesSnap.exists && Array.isArray(devicesSnap.data()?.tokens)
      ? devicesSnap.data().tokens
      : [];
    const tokens = rawTokens
      .map((t) => (typeof t === 'string' ? t.trim() : typeof t?.token === 'string' ? t.token.trim() : ''))
      .filter((t) => t.length > 0);
    if (tokens.length > 0) {
      await sendFcm({
        tokens,
        notification: {
          title: `New B2B Quote: ${parsed.data.companyName}`,
          body: `${parsed.data.productType} (${parsed.data.quantity})`,
        },
        data: { quoteId },
      });
      fcmSentCount = tokens.length;
    }
  }

  return {
    statusCode: 201,
    body: { ok: true, quoteId, fcmSentCount },
  };
}
