import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, env } from '../config/env.js';
import { providers } from '../providers/index.js';
import { consume } from './usage.service.js';
import { sha256 } from '../utils/hash.js';
import { AppError } from '../utils/AppError.js';

export const TTS_SPEAKERS = Object.freeze({
  'en-IN': 'aparna_en_edtech',
  'hi-IN': 'aparna_hi_customer',
  'bn-IN': 'roopa_bn_conversational',
  'gu-IN': 'pooja_gu_conversational',
  'kn-IN': 'chaitra_kn_narration',
  'ml-IN': 'anagha_ml_companion',
  'mr-IN': 'ritu_mr_narration',
  'od-IN': 'jyotirmayee_or_edtech',
  'pa-IN': 'harpreet_pa_narration',
  'ta-IN': 'gokul_ta_narration',
  'te-IN': 'kavitha_te_narration',
});

export function isTtsSupported(language) {
  return Object.prototype.hasOwnProperty.call(TTS_SPEAKERS, language);
}

export function speakerFor(language) {
  if (language === 'hi-IN') return env.SARVAM_TTS_SPEAKER_HI || TTS_SPEAKERS['hi-IN'];
  if (language === 'en-IN') return env.SARVAM_TTS_SPEAKER_EN || TTS_SPEAKERS['en-IN'];
  if (isTtsSupported(language)) return TTS_SPEAKERS[language];
  return null;
}

export function speechCachePath(language, speaker, text) {
  return path.join(DATA_DIR, 'tts', `${sha256(`${language}|${speaker}|${text}`)}.wav`);
}

// A cached speech file costs no daily unit (§17, §12.6).
export async function speak({ userId, text, language }) {
  const speaker = speakerFor(language);
  if (!speaker) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Read aloud is not available for this language.');
  }
  const cachePath = speechCachePath(language, speaker, text);
  if (fs.existsSync(cachePath)) {
    return fs.readFileSync(cachePath);
  }
  await consume(userId, 'tts');
  const buffer = await providers.tts.speak({ text, language, speaker, userId });
  fs.mkdirSync(path.dirname(cachePath), { recursive: true });
  fs.writeFileSync(cachePath, buffer);
  return buffer;
}
