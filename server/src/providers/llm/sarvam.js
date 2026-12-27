import { env } from '../../config/env.js';
import { emptyError, httpError, networkError } from '../errors.js';

// Live sarvam-105b with reasoning_effort 'low' uses about 1500-3500 hidden reasoning tokens even
// for short prompts, and reasoning tokens count toward max_tokens. The planned small budgets
// (feedback 200, follow-up 150) returned empty content with finish_reason "length" in live tests,
// so every call starts with at least this budget. If the answer is still cut off, retry once more.
const MIN_TOKEN_BUDGET = 4096;
const RETRY_MAX_TOKENS = 8192;

async function requestCompletion({ system, prompt, maxTokens, temperature, timeoutMs }) {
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
  const choice = data?.choices?.[0];
  const text = choice?.message?.content;
  return {
    text: text ? String(text) : '',
    finishReason: choice?.finish_reason ?? null,
    usage: data?.usage ?? null,
  };
}

// Live sarvam-105b sometimes echoes the ANSWER label named in the shared system prompt and
// returns "\n<ANSWER>\n...\n</ANSWER>" or "ANSWER\n...". Keep only the answer text.
// JSON answers start with "[" or "{" and are left unchanged.
export function stripAnswerLabel(raw) {
  const text = String(raw ?? '').trim();
  const tagged = /^<ANSWER>\s*([\s\S]*?)\s*<\/ANSWER>$/i.exec(text);
  if (tagged) return tagged[1].trim();
  const openOnly = /^<ANSWER>\s*([\s\S]*)$/i.exec(text);
  if (openOnly) return openOnly[1].replace(/\s*<\/ANSWER>$/i, '').trim();
  const labelled = /^ANSWER\s*:?\s*\n+([\s\S]*)$/.exec(text);
  if (labelled) return labelled[1].trim();
  const inline = /^ANSWER:\s*([\s\S]*)$/.exec(text);
  if (inline) return inline[1].trim();
  return text;
}

export function createSarvamLlm() {
  return {
    async generate({ system, prompt, maxTokens, temperature, timeoutMs }) {
      const requested = Number(maxTokens) || 0;
      const budget = Math.max(requested, MIN_TOKEN_BUDGET);
      const first = await requestCompletion({ system, prompt, maxTokens: budget, temperature, timeoutMs });
      const firstText = stripAnswerLabel(first.text);

      // A cut-off answer ("length") can be a half-written JSON object even when it is non-empty.
      // Retry once with a larger budget before returning anything truncated.
      if (first.finishReason === 'length' && budget < RETRY_MAX_TOKENS) {
        const second = await requestCompletion({ system, prompt, maxTokens: RETRY_MAX_TOKENS, temperature, timeoutMs });
        const secondText = stripAnswerLabel(second.text);
        if (secondText) return { text: secondText, usage: second.usage };
        if (firstText) return { text: firstText, usage: first.usage };
        throw emptyError();
      }

      if (firstText) return { text: firstText, usage: first.usage };
      throw emptyError();
    },
  };
}
