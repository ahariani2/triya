export const RESEND_API_URL = 'https://api.resend.com/emails';

/**
 * Send a transactional email via Resend REST API using native Node 20 `fetch`.
 * Extracts `Idempotency-Key` from `payload.headers` and passes it as an HTTP request header.
 */
export async function sendResendEmail({ apiKey, payload, fetchImpl = fetch }) {
  if (!apiKey) {
    throw new Error('RESEND_API_KEY is required to send emails');
  }

  const rawHeaders = payload?.headers && typeof payload.headers === 'object' ? { ...payload.headers } : {};
  const idempotencyKey =
    rawHeaders['Idempotency-Key'] || rawHeaders['idempotency-key'] || undefined;
  delete rawHeaders['Idempotency-Key'];
  delete rawHeaders['idempotency-key'];

  const body = {
    from: payload.from,
    to: payload.to,
    subject: payload.subject,
    html: payload.html,
    ...(payload.reply_to ? { reply_to: payload.reply_to } : {}),
    ...(Object.keys(rawHeaders).length > 0 ? { headers: rawHeaders } : {}),
  };

  const res = await fetchImpl(RESEND_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Resend API error (${res.status}): ${errText || res.statusText}`);
  }

  return res.json().catch(() => ({ ok: true }));
}

/**
 * Build a `sendEmail(payload)` callback bound to `apiKey`, or `null` when unconfigured.
 */
export function createResendSender(apiKey, fetchImpl = fetch) {
  const cleanKey = typeof apiKey === 'string' ? apiKey.trim() : '';
  if (!cleanKey) {
    return null;
  }
  return (payload) => sendResendEmail({ apiKey: cleanKey, payload, fetchImpl });
}
