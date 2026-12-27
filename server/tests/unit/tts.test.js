import { describe, it, expect } from 'vitest';
import { TTS_SPEAKERS, isTtsSupported, speakerFor, speak } from '../../src/services/tts.service.js';

describe('TTS speaker mapping', () => {
  it('maps all 11 Bulbul v4 Flash supported languages to valid voices', () => {
    const supported = [
      'en-IN',
      'hi-IN',
      'bn-IN',
      'gu-IN',
      'kn-IN',
      'ml-IN',
      'mr-IN',
      'od-IN',
      'pa-IN',
      'ta-IN',
      'te-IN',
    ];
    for (const lang of supported) {
      expect(isTtsSupported(lang)).toBe(true);
      expect(typeof TTS_SPEAKERS[lang]).toBe('string');
      expect(speakerFor(lang)).toBeTruthy();
    }
  });

  it('uses Odia persona tag _or_ for od-IN and rejects Nepali and unsupported codes', async () => {
    expect(TTS_SPEAKERS['od-IN']).toContain('_or_');
    expect(isTtsSupported('ne-IN')).toBe(false);
    expect(speakerFor('ne-IN')).toBeNull();
    expect(isTtsSupported('as-IN')).toBe(false);
    expect(speakerFor('as-IN')).toBeNull();
    await expect(speak({ userId: '000000000000000000000001', text: 'नमस्ते', language: 'ne-IN' })).rejects.toMatchObject({
      status: 422,
      code: 'VALIDATION_ERROR',
    });
  });
});
