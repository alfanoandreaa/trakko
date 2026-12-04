import "server-only";

// Rate limit in memoria (finestra scorrevole). È volutamente semplice: su Vercel ogni
// istanza serverless ha la sua memoria, quindi è una protezione "best effort" contro
// i click ripetuti e gli abusi banali, non un limite globale garantito.

const buckets = new Map<string, number[]>();
const maxBuckets = 5000;

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export function checkRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const recent = (buckets.get(key) ?? []).filter((timestamp) => now - timestamp < windowMs);

  if (recent.length >= limit) {
    buckets.set(key, recent);
    const retryAfterMs = windowMs - (now - recent[0]);
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)) };
  }

  recent.push(now);
  buckets.set(key, recent);

  if (buckets.size > maxBuckets) {
    pruneBuckets(now, windowMs);
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

function pruneBuckets(now: number, windowMs: number) {
  for (const [key, timestamps] of buckets) {
    const last = timestamps[timestamps.length - 1];
    if (last === undefined || now - last > windowMs) {
      buckets.delete(key);
    }
  }
}
