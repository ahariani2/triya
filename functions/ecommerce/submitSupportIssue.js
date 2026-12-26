import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { SupportTicketSchema } from '../shared/schemas/order.js';
import { scrubSupportDiagnostics } from '../shared/utils/sanitize.js';
import { checkAndIncrementRateLimit } from './rateLimit.js';
import { buildSupportIssueAlertEmail, FROM_ADDRESS, SUPPORT_ALERT_EMAIL } from './emailTemplates.js';
import { defaultLogger, deriveErrorCode, logLifecycle } from './logger.js';

export const SUPPORT_IP_LIMIT_PER_HOUR = 3;
export const SUPPORT_EMAIL_DAILY_CIRCUIT_BREAKER = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

export const SubmitSupportIssueRequestSchema = z
  .object({
    email: z.string().trim().email().optional().or(z.literal('')),
    message: z.string().trim().min(1).max(2000),
    diagnostics: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

/**
 * Pure, dependency-injected `submitSupportIssue` handler (TDD v2.1 §4 & §6 #9).
 * - Enforces 3/IP/hr rate limit.
 * - Scrubs emails, phones, and query strings from diagnostics.
 * - ALWAYS persists `support_tickets/{ticketId}` to Firestore so zero genuine reports are lost.
 * - Enforces 20/day Resend email circuit breaker (sends 1 digest warning when tripped).
 */
export async function handleSubmitSupportIssue({
  body,
  clientIp = '0.0.0.0',
  db,
  sendEmail = null,
  logger = defaultLogger,
  nowMs = Date.now(),
}) {
  const startMs = Date.now();

  try {
    const parsed = SubmitSupportIssueRequestSchema.safeParse(body);
    if (!parsed.success) {
      logLifecycle(logger, {
        fn: 'submitSupportIssue',
        outcome: 'invalid',
        durationMs: Date.now() - startMs,
        errorCode: 'invalid_payload',
      });
      return { statusCode: 400, body: { error: 'Please enter a message (1–2000 characters).' } };
    }

    const rateResult = await checkAndIncrementRateLimit({
      db,
      namespace: 'support_ip',
      key: clientIp,
      limit: SUPPORT_IP_LIMIT_PER_HOUR,
      nowMs,
    });
    if (!rateResult.allowed) {
      logLifecycle(logger, {
        fn: 'submitSupportIssue',
        outcome: 'rate_limited',
        durationMs: Date.now() - startMs,
        errorCode: 'ip_rate_limit',
      });
      return {
        statusCode: 429,
        body: { error: 'You have submitted several reports recently. Please try again in an hour.' },
      };
    }

    const ticketId = `tkt_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const cleanEmail = parsed.data.email ? parsed.data.email.trim().toLowerCase() : undefined;
    const cleanDiagnostics = scrubSupportDiagnostics(parsed.data.diagnostics || {});

    const ticket = SupportTicketSchema.parse({
      ticketId,
      ...(cleanEmail ? { email: cleanEmail, emailNormalized: cleanEmail } : {}),
      message: parsed.data.message.trim(),
      status: 'OPEN',
      diagnostics: cleanDiagnostics,
      createdAt: new Date(nowMs),
    });

    // Always persist to Firestore first so Triya Admin Support Inbox never loses a ticket
    await db.collection('support_tickets').doc(ticketId).set(ticket);

    let emailDispatched = false;
    let circuitBreakerTripped = false;

    if (typeof sendEmail === 'function') {
      const dayKey = new Date(nowMs).toISOString().slice(0, 10);
      const emailQuota = await checkAndIncrementRateLimit({
        db,
        namespace: 'support_email_daily',
        key: dayKey,
        limit: SUPPORT_EMAIL_DAILY_CIRCUIT_BREAKER,
        windowMs: DAY_MS,
        nowMs,
      });

      if (emailQuota.allowed) {
        await sendEmail(buildSupportIssueAlertEmail(ticket));
        emailDispatched = true;
      } else {
        circuitBreakerTripped = true;
        // Send at most 1 digest warning email per day when circuit breaker trips
        const digestQuota = await checkAndIncrementRateLimit({
          db,
          namespace: 'support_email_digest_warn',
          key: dayKey,
          limit: 1,
          windowMs: DAY_MS,
          nowMs,
        });
        if (digestQuota.allowed) {
          await sendEmail({
            from: FROM_ADDRESS,
            to: SUPPORT_ALERT_EMAIL,
            subject: `[Circuit Breaker] Support email limit (${SUPPORT_EMAIL_DAILY_CIRCUIT_BREAKER}/day) reached`,
            headers: { 'Idempotency-Key': `support_circuit_breaker_${dayKey}` },
            html: `<p>Support alert emails have been paused for ${dayKey} to protect order email quota. All new tickets remain saved in Triya Admin Support Inbox.</p>`,
          });
        }
      }
    }

    logLifecycle(logger, {
      fn: 'submitSupportIssue',
      outcome: 'ok',
      durationMs: Date.now() - startMs,
      ticketId,
      emailDispatched,
      circuitBreakerTripped,
    });

    return {
      statusCode: 201,
      body: {
        ticketId,
        status: 'OPEN',
        emailDispatched,
        circuitBreakerTripped,
      },
    };
  } catch (err) {
    logLifecycle(logger, {
      fn: 'submitSupportIssue',
      outcome: 'error',
      durationMs: Date.now() - startMs,
      errorCode: deriveErrorCode(err),
    });
    throw err;
  }
}
