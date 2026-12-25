import { env } from '../../config/env.js';
import { DECISION_TIMEOUT_MS } from '../../config/constants.js';
import { emptyError, httpError, networkError } from '../errors.js';

export function createPrismDecision() {
  return {
    async decide({ state, questions, timeoutMs }) {
      const base = env.SARVAM_BASE_URL.replace(/\/+$/, '');
      let res;
      try {
        res = await fetch(`${base}/v2/systemone`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-subscription-key': env.SARVAM_API_KEY,
          },
          body: JSON.stringify({ model: 'sarvam-prism', state, questions }),
          signal: AbortSignal.timeout(timeoutMs ?? DECISION_TIMEOUT_MS),
        });
      } catch (err) {
        throw networkError(err);
      }
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw httpError(res.status, body, res.headers.get('retry-after'));
      }
      const data = await res.json().catch(() => null);
      const raw = data?.answers;
      if (!raw || typeof raw !== 'object') throw emptyError();
      const answers = {};
      for (const id of Object.keys(questions)) {
        const entry = raw[id];
        const prob = typeof entry === 'number' ? entry : entry?.noul;
        if (typeof prob !== 'number' || Number.isNaN(prob)) throw emptyError();
        answers[id] = prob;
      }
      return { answers };
    },
  };
}
