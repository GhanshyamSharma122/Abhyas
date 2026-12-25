import { env } from '../../config/env.js';
import { emptyError, httpError, networkError } from '../errors.js';

export function createSarvamLlm() {
  return {
    async generate({ system, prompt, maxTokens, temperature, timeoutMs }) {
      const base = env.SARVAM_BASE_URL.replace(/\/+$/, '');
      let res;
      try {
        res = await fetch(`${base}/v2/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${env.SARVAM_API_KEY}`,
          },
          body: JSON.stringify({
            model: env.SARVAM_LLM_MODEL,
            messages: [
              { role: 'system', content: system },
              { role: 'user', content: prompt },
            ],
            temperature,
            max_tokens: maxTokens,
            stream: false,
            reasoning_effort: 'low',
          }),
          signal: AbortSignal.timeout(timeoutMs ?? 120000),
        });
      } catch (err) {
        throw networkError(err);
      }
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw httpError(res.status, body, res.headers.get('retry-after'));
      }
      const data = await res.json().catch(() => null);
      const text = data?.choices?.[0]?.message?.content;
      if (!text || !String(text).trim()) throw emptyError();
      return { text: String(text), usage: data?.usage ?? null };
    },
  };
}
