export const LIMITS = { quiz: { def: 10, max: 100, batch: 10, maxBatches: 10 }, qna: { def: 5, max: 50, batch: 5, maxBatches: 10 } };
export const CHARS_PER_CHUNK = 1500;
export const SENTENCES_PER_CHUNK = 6;
export const MAX_SOURCE_CHARS = 100_000;
export const MAX_ANSWER_CHARS = 5000;
export const PDF_MAX_BYTES = 10 * 1024 * 1024;
export const PDF_MAX_OCR_PAGES = 10;
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const AUDIO_MAX_BYTES = 2 * 1024 * 1024;
export const JSON_MAX_BYTES = 1024 * 1024;
export const TTS_MAX_CHARS = 1000;
export const LLM_TIMEOUT_MS = 120_000;
// Live sarvam-105b lesson generation takes ~19 s for one step, so an interactive
// request is given enough room to finish on its first attempt instead of failing
// near the 20 s boundary and forcing a slow retry.
export const LLM_INTERACTIVE_TIMEOUT_MS = 45_000;
export const DECISION_TIMEOUT_MS = 20_000;
export const MAX_RETRIES = 2;
export const INTERACTIVE_MAX_RETRIES = 1;
export const MAX_JOB_ATTEMPTS = 3;
export const CONTRADICTION_THRESHOLD = 0.7;
export const CONTRADICTION_PENALTY = 2;
export const THRESHOLDS = { lenient: { full: 0.50, half: 0.20 }, balanced: { full: 0.70, half: 0.30 }, strict: { full: 0.85, half: 0.50 } };
