import { SarvamAIClient } from 'sarvamai';
import { env } from '../../config/env.js';
import { emptyError, fromSdkError } from '../errors.js';

// sarvam-translate:v1 supports all 23 languages (en-IN + 22 scheduled Indian languages),
// formal mode only, up to 2,000 characters per request.
export function createSarvamTranslate() {
  return {
    async translate({ text, sourceLanguage, targetLanguage }) {
      const client = new SarvamAIClient({ apiSubscriptionKey: env.SARVAM_API_KEY });
      try {
        const res = await client.text.translate({
          input: text,
          source_language_code: sourceLanguage,
          target_language_code: targetLanguage,
          model: 'sarvam-translate:v1',
          mode: 'formal',
        });
        const translated = res?.translated_text;
        if (!translated || !String(translated).trim()) throw emptyError();
        return { text: String(translated).trim() };
      } catch (err) {
        throw err?.retryable ? err : fromSdkError(err);
      }
    },
  };
}
