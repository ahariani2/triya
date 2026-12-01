import { createHash } from 'node:crypto';

export const DEFAULT_RATE_LIMIT_TTL_MS = 60 * 60 * 1000; // 1 hour

export function hashRateLimitKey(namespace, rawKey) {
  const digest = createHash('sha256')
    .update(`${namespace}:${String(rawKey || 'unknown')}`)
    .digest('hex')
    .slice(0, 32);
  return `${namespace}_${digest}`;
}

/**
 * Durable fixed-window rate limiter backed by Firestore `rate_limits/{key}` (TDD §2.5).
 * Returns `{ allowed: boolean, count: number, limit: number }`.
 */
export async function checkAndIncrementRateLimit({
  db,
  namespace,
  key,
  limit,
  windowMs = DEFAULT_RATE_LIMIT_TTL_MS,
  nowMs = Date.now(),
}) {
  const bucket = Math.floor(nowMs / windowMs);
  const docId = `${hashRateLimitKey(namespace, key)}_${bucket}`;
  const ref = db.collection('rate_limits').doc(docId);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const current = snap.exists ? snap.data().count || 0 : 0;

    if (current >= limit) {
      return { allowed: false, count: current, limit };
    }

    const nextCount = current + 1;
    tx.set(ref, {
      namespace,
      count: nextCount,
      updatedAt: new Date(nowMs),
      expiresAt: new Date(nowMs + windowMs),
    });

    return { allowed: true, count: nextCount, limit };
  });
}
