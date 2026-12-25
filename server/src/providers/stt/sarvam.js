import { SarvamAIClient } from 'sarvamai';
import { env } from '../../config/env.js';
import { emptyError, fromSdkError } from '../errors.js';

export function createSarvamStt() {
  return {
    async transcribe({ file, language }) {
      const client = new SarvamAIClient({ apiSubscriptionKey: env.SARVAM_API_KEY });
      try {
        const uploadable = new File([file.buffer], file.filename || 'audio.wav', { type: 'audio/wav' });
        const res = await client.speechToText.transcribe({
          file: uploadable,
          model: 'saaras:v4',
          mode: 'codemix',
          language_code: language,
        });
        const text = res?.transcript;
        if (!text || !String(text).trim()) throw emptyError();
        return { text: String(text) };
      } catch (err) {
        throw err?.retryable ? err : fromSdkError(err);
      }
    },
  };
}
