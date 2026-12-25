import { MAX_RETRIES } from '../config/constants.js';

const RETRYABLE_STATUS = new Set([429, 500, 502, 503]);

export function isRetryable(err) {
  if (!err) return false;
  if (typeof err.retryable === 'boolean') return err.retryable;
  const status = err.status ?? err.statusCode;
  if (status === undefined || status === null) return true; // network error, timeout, empty output
  return RETRYABLE_STATUS.has(status);
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function retryAfterMs(err) {
  const raw = err?.retryAfter ?? err?.response?.headers?.get?.('retry-after') ?? null;
  if (!raw) return null;
  const seconds = Number(raw);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(raw);
  if (Number.isFinite(date)) return Math.max(0, date - Date.now());
  return null;
}

// Retries on timeout, network error, empty output, 429, 500, 502, 503.
// Waits Retry-After when present, else 1 s then 3 s. Interactive calls wait at most 3 s.
export async function withRetry(fn, { retries = MAX_RETRIES, maxWaitMs } = {}) {
  const delays = [1000, 3000];
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await fn(attempt);
    } catch (err) {
      if (attempt >= retries || !isRetryable(err)) throw err;
      let wait = retryAfterMs(err);
      if (wait === null) wait = delays[Math.min(attempt, delays.length - 1)];
      if (maxWaitMs !== undefined) wait = Math.min(wait, maxWaitMs);
      await sleep(wait);
    }
  }
}
