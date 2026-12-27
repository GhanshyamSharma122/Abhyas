import { env } from '../config/env.js';
import {
  LLM_TIMEOUT_MS,
  LLM_INTERACTIVE_TIMEOUT_MS,
  DECISION_TIMEOUT_MS,
  MAX_RETRIES,
  INTERACTIVE_MAX_RETRIES,
} from '../config/constants.js';
import { withRetry } from '../utils/retry.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../config/logger.js';
import { logUsage } from '../services/usage.service.js';
import { createMockLlm } from './llm/mock.js';
import { createSarvamLlm } from './llm/sarvam.js';
import { createMockDecision } from './decision/mock.js';
import { createPrismDecision } from './decision/prism.js';
import { createLlmDecision } from './decision/llm.js';
import { createMockStt } from './stt/mock.js';
import { createSarvamStt } from './stt/sarvam.js';
import { createMockOcr } from './ocr/mock.js';
import { createSarvamOcr } from './ocr/sarvam.js';
import { createMockTts } from './tts/mock.js';
import { createSarvamTts } from './tts/sarvam.js';
import { createMockTranslate } from './translate/mock.js';
import { createSarvamTranslate } from './translate/sarvam.js';

function wrap(name, task, impl, { interactiveDefault = false, interactiveTimeoutMs = LLM_INTERACTIVE_TIMEOUT_MS, jobTimeoutMs = LLM_TIMEOUT_MS } = {}) {
  return async (input = {}) => {
    const interactive = input.interactive ?? interactiveDefault;
    const timeoutMs = input.timeoutMs ?? (interactive ? interactiveTimeoutMs : jobTimeoutMs);
    const retries = interactive ? INTERACTIVE_MAX_RETRIES : MAX_RETRIES;
    const started = Date.now();
    try {
      const out = await withRetry(() => impl({ ...input, timeoutMs }), {
        retries,
        maxWaitMs: interactive ? 3000 : undefined,
      });
      logger.info({ provider: name, task, ms: Date.now() - started, ok: true, units: 1 }, 'provider call');
      try {
        await logUsage({ userId: input.userId, provider: name, task, units: 1 });
      } catch {
        // usage logging must never break a provider call
      }
      return out;
    } catch (err) {
      logger.info({ provider: name, task, ms: Date.now() - started, ok: false, units: 0 }, 'provider call');
      if (err instanceof AppError) throw err;
      const status = err?.status ?? err?.statusCode;
      if (status === 402) logger.warn({ provider: name, task, status }, 'credits exhausted');
      throw new AppError(502, 'AI_UNAVAILABLE', 'The AI service is unavailable. Please try again.');
    }
  };
}

const llmRaw = env.LLM_PROVIDER === 'sarvam' ? createSarvamLlm() : createMockLlm();
const decisionRaw =
  env.DECISION_PROVIDER === 'prism'
    ? createPrismDecision()
    : env.DECISION_PROVIDER === 'llm'
      ? createLlmDecision(llmRaw.generate)
      : createMockDecision();
const sttRaw = env.STT_PROVIDER === 'sarvam' ? createSarvamStt() : createMockStt();
const ocrRaw = env.OCR_PROVIDER === 'sarvam' ? createSarvamOcr() : createMockOcr();
const ttsRaw = env.TTS_PROVIDER === 'sarvam' ? createSarvamTts() : createMockTts();
const translateRaw = env.TRANSLATE_PROVIDER === 'sarvam' ? createSarvamTranslate() : createMockTranslate();

export const providers = {
  llm: {
    name: env.LLM_PROVIDER,
    generate: wrap(env.LLM_PROVIDER, 'llm', llmRaw.generate, {
      interactiveTimeoutMs: LLM_INTERACTIVE_TIMEOUT_MS,
      jobTimeoutMs: LLM_TIMEOUT_MS,
    }),
  },
  decision: {
    name: env.DECISION_PROVIDER,
    decide: wrap(env.DECISION_PROVIDER, 'decision', decisionRaw.decide, {
      interactiveDefault: true,
      interactiveTimeoutMs: DECISION_TIMEOUT_MS,
      jobTimeoutMs: DECISION_TIMEOUT_MS,
    }),
  },
  stt: {
    name: env.STT_PROVIDER,
    transcribe: wrap(env.STT_PROVIDER, 'stt', sttRaw.transcribe),
  },
  ocr: {
    name: env.OCR_PROVIDER,
    parse: wrap(env.OCR_PROVIDER, 'ocr', ocrRaw.parse),
  },
  tts: {
    name: env.TTS_PROVIDER,
    speak: wrap(env.TTS_PROVIDER, 'tts', ttsRaw.speak),
  },
  translate: {
    name: env.TRANSLATE_PROVIDER,
    translate: wrap(env.TRANSLATE_PROVIDER, 'translate', translateRaw.translate, {
      interactiveDefault: true,
    }),
  },
};

export default providers;
