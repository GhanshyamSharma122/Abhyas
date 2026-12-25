export function httpError(status, body, retryAfter) {
  const err = new Error(`Upstream request failed with status ${status}`);
  err.status = status;
  err.body = body;
  if (retryAfter) err.retryAfter = retryAfter;
  return err;
}

export function networkError(cause) {
  const err = new Error(cause?.name === 'TimeoutError' || cause?.name === 'AbortError' ? 'Upstream timeout' : 'Upstream network error');
  err.retryable = true;
  return err;
}

export function emptyError() {
  const err = new Error('Upstream returned empty output');
  err.retryable = true;
  return err;
}

// Normalise SDK errors so the retry policy and error mapping see a status code.
export function fromSdkError(err) {
  if (!err || typeof err !== 'object') return networkError(null);
  if (err.status !== undefined || err.statusCode !== undefined) return err;
  if (err.cause || /timeout|network|fetch failed|ECONN|ENOTFOUND/i.test(String(err.message ?? ''))) return networkError(err);
  return err;
}
