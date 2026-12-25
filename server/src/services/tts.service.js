import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, env } from '../config/env.js';
import { providers } from '../providers/index.js';
import { consume } from './usage.service.js';
import { sha256 } from '../utils/hash.js';

export function speakerFor(language) {
  return language === 'hi-IN' ? env.SARVAM_TTS_SPEAKER_HI : env.SARVAM_TTS_SPEAKER_EN;
}

export function speechCachePath(language, speaker, text) {
  return path.join(DATA_DIR, 'tts', `${sha256(`${language}|${speaker}|${text}`)}.wav`);
}

// A cached speech file costs no daily unit (§17, §12.6).
export async function speak({ userId, text, language }) {
  const speaker = speakerFor(language);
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
