import { SYSTEM } from '../../prompts/common.js';
import { buildDecisionFallbackPrompt } from '../../prompts/decisionFallback.js';
import { parseJsonObject } from '../../utils/json.js';
import { emptyError } from '../errors.js';

// Development-only fallback: asks the LLM for the same probabilities (not calibrated).
export function createLlmDecision(generate) {
  return {
    async decide({ state, questions, userId, timeoutMs }) {
      const prompt = buildDecisionFallbackPrompt({ state, questions });
      const { text } = await generate({
        system: SYSTEM,
        prompt,
        maxTokens: 300,
        temperature: 0,
        userId,
        timeoutMs,
      });
      const obj = parseJsonObject(text);
      const answers = {};
      for (const id of Object.keys(questions)) {
        const p = Number(obj[id]);
        if (!Number.isFinite(p)) throw emptyError();
        answers[id] = Math.min(1, Math.max(0, p));
      }
      return { answers };
    },
  };
}
