import { providers } from '../providers/index.js';
import { consume } from './usage.service.js';

export const TRANSLATE_MAX_CHARS = 2000;

export async function translateText({ userId, text, sourceLanguage, targetLanguage }) {
  const input = String(text ?? '').trim();
  if (!input || sourceLanguage === targetLanguage) {
    return { text: input, sourceLanguage, targetLanguage };
  }
  await consume(userId, 'translate');
  const out = await providers.translate.translate({
    text: input,
    sourceLanguage,
    targetLanguage,
    userId,
    interactive: true,
  });
  return {
    text: out.text,
    sourceLanguage,
    targetLanguage,
  };
}
