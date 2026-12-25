import { SarvamAIClient } from 'sarvamai';
import { env } from '../../config/env.js';
import { emptyError, fromSdkError } from '../errors.js';

export function createSarvamTts() {
  return {
    async speak({ text, language, speaker }) {
      const client = new SarvamAIClient({ apiSubscriptionKey: env.SARVAM_API_KEY });
      try {
        const res = await client.textToSpeech.convert({
          text,
          language_code: language,
          model: 'bulbul:v4-flash',
          speaker,
          output_audio_codec: 'wav',
        });
        const audios = res?.audios;
        if (!Array.isArray(audios) || audios.length === 0) throw emptyError();
        return Buffer.concat(audios.map((a) => Buffer.from(a, 'base64')));
      } catch (err) {
        throw err?.retryable ? err : fromSdkError(err);
      }
    },
  };
}
