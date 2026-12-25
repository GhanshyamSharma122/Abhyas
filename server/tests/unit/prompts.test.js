import { describe, expect, it } from 'vitest';
import { languageName } from '../../src/prompts/common.js';

describe('prompt language names', () => {
  it('names every supported Indian language explicitly', () => {
    expect(languageName('en-IN')).toContain('English');
    expect(languageName('hi-IN')).toContain('Hindi');
    expect(languageName('bn-IN')).toContain('Bengali');
    expect(languageName('mr-IN')).toContain('Marathi');
    expect(languageName('ta-IN')).toContain('Tamil');
    expect(languageName('te-IN')).toContain('Telugu');
  });

  it('falls back safely for old or malformed data', () => {
    expect(languageName('unknown')).toBe('English (India)');
  });
});
