import { describe, expect, it } from 'vitest';
import { createMockTranslate } from '../../src/providers/translate/mock.js';
import { TRANSLATE_MAX_CHARS, translateText } from '../../src/services/translate.service.js';
import { translateSchema } from '../../src/middlewares/validate.js';

describe('translate feature', () => {
  it('validates input up to 2000 chars and supports Nepali', () => {
    expect(TRANSLATE_MAX_CHARS).toBe(2000);
    const ok = translateSchema.validate({
      text: 'Hello world',
      sourceLanguage: 'en-IN',
      targetLanguage: 'ne-IN',
    });
    expect(ok.error).toBeUndefined();

    const tooLong = translateSchema.validate({
      text: 'a'.repeat(2001),
      sourceLanguage: 'en-IN',
      targetLanguage: 'hi-IN',
    });
    expect(tooLong.error).toBeDefined();
  });

  it('mock translate returns deterministic tagged text', async () => {
    const provider = createMockTranslate();
    const out = await provider.translate({
      text: 'Plants make glucose.',
      sourceLanguage: 'en-IN',
      targetLanguage: 'ne-IN',
    });
    expect(out.text).toBe('[ne-IN] Plants make glucose.');
  });

  it('returns original text unchanged when source and target languages match', async () => {
    const out = await translateText({
      userId: '000000000000000000000001',
      text: 'Same language',
      sourceLanguage: 'hi-IN',
      targetLanguage: 'hi-IN',
    });
    expect(out.text).toBe('Same language');
  });
});
