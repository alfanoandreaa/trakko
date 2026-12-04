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

const budgets = new Map<string, { amount: number; at: number }[]>();

/**
 * Come checkRateLimit, ma ogni richiesta "pesa" `amount` (es. caratteri da tradurre).
 * Consuma il budget solo se c'è spazio sufficiente.
 */
export function consumeBudget(key: string, amount: number, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const recent = (budgets.get(key) ?? []).filter((entry) => now - entry.at < windowMs);
  const used = recent.reduce((total, entry) => total + entry.amount, 0);

  if (used + amount > limit) {
    budgets.set(key, recent);
    const oldest = recent[0]?.at ?? now;
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)) };
  }

  if (amount > 0) recent.push({ amount, at: now });
  budgets.set(key, recent);

  if (budgets.size > maxBuckets) {
    for (const [budgetKey, entries] of budgets) {
      const last = entries[entries.length - 1];
      if (last === undefined || now - last.at > windowMs) budgets.delete(budgetKey);
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

/** Solo per i test: azzera tutti i contatori. */
export function resetRateLimitsForTests() {
  buckets.clear();
  budgets.clear();
}
