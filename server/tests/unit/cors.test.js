import { describe, expect, it } from 'vitest';
import { normalizeOrigin } from '../../src/config/env.js';

describe('CORS origin normalization', () => {
  it('removes whitespace and trailing slashes', () => {
    expect(normalizeOrigin('  https://abhyas-ftm7.onrender.com/  ')).toBe('https://abhyas-ftm7.onrender.com');
  });
});
