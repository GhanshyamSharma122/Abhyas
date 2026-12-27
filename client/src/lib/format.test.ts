import { describe, expect, it } from 'vitest';
import {
  appendText,
  collapseSpaces,
  formatDate,
  formatDateTime,
  formatDuration,
  formatOneDecimal,
  formatPercent,
  formatScoreOutOfTen,
  isTtsSupported,
  newDraftKey,
  optionLetter,
  parseKeywords,
  toSpeechText,
} from './format';

describe('format helpers', () => {
  it('optionLetter maps 0..3 to A..D', () => {
    expect([0, 1, 2, 3].map(optionLetter)).toEqual(['A', 'B', 'C', 'D']);
  });

  it('formatDuration gives mm:ss', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(65)).toBe('01:05');
    expect(formatDuration(300)).toBe('05:00');
    expect(formatDuration(-4)).toBe('00:00');
  });

  it('formatOneDecimal rounds to one decimal and drops .0', () => {
    expect(formatOneDecimal(8)).toBe('8');
    expect(formatOneDecimal(7.55)).toBe('7.6');
    expect(formatOneDecimal(7.04)).toBe('7');
    expect(formatOneDecimal(0)).toBe('0');
  });

  it('formats percentages and scores, with an em dash for null', () => {
    expect(formatPercent(null)).toBe('—');
    expect(formatPercent(72.5)).toBe('72.5%');
    expect(formatPercent(100)).toBe('100%');
    expect(formatScoreOutOfTen(null)).toBe('—');
    expect(formatScoreOutOfTen(7.5)).toBe('7.5 / 10');
    expect(formatScoreOutOfTen(8)).toBe('8 / 10');
  });

  it('returns an empty string for invalid dates', () => {
    expect(formatDate('not a date')).toBe('');
    expect(formatDateTime('not a date')).toBe('');
    expect(formatDate('2026-12-25T10:00:00.000Z')).not.toBe('');
  });

  it('toSpeechText keeps short text unchanged', () => {
    expect(toSpeechText('Good answer.', 1000)).toBe('Good answer.');
    expect(toSpeechText('x'.repeat(1000), 1000)).toBe('x'.repeat(1000));
  });

  it('toSpeechText cuts at the last sentence end within the limit', () => {
    const text = `${'a'.repeat(20)}. ${'b'.repeat(20)}! ${'c'.repeat(20)}? tail`;
    expect(toSpeechText(text, 50)).toBe(`${'a'.repeat(20)}. ${'b'.repeat(20)}!`);
  });

  it('toSpeechText understands the Devanagari danda and hard-cuts when no sentence end exists', () => {
    const hindi = `${'क'.repeat(10)}। ${'ख'.repeat(30)}`;
    expect(toSpeechText(hindi, 14)).toBe(`${'क'.repeat(10)}।`);
    expect(toSpeechText('x'.repeat(30), 10)).toBe('xxxxxxxxxx');
  });

  it('collapseSpaces and appendText tidy whitespace', () => {
    expect(collapseSpaces('  a   b\n c ')).toBe('a b c');
    expect(appendText('', ' hello ')).toBe('hello');
    expect(appendText('first', 'second')).toBe('first second');
    expect(appendText('first   ', '  second  ')).toBe('first second');
    expect(appendText('first', '   ')).toBe('first');
  });

  it('parseKeywords splits on commas and drops empty entries', () => {
    expect(parseKeywords('')).toEqual([]);
    expect(parseKeywords(' DNA, RNA ,, chromosome ')).toEqual(['DNA', 'RNA', 'chromosome']);
  });

  it('newDraftKey returns unique keys', () => {
    const keys = new Set(Array.from({ length: 50 }, newDraftKey));
    expect(keys.size).toBe(50);
  });

  it('checks Bulbul v4 Flash read-aloud language support', () => {
    expect(isTtsSupported('en-IN')).toBe(true);
    expect(isTtsSupported('hi-IN')).toBe(true);
    expect(isTtsSupported('bn-IN')).toBe(true);
    expect(isTtsSupported('gu-IN')).toBe(true);
    expect(isTtsSupported('kn-IN')).toBe(true);
    expect(isTtsSupported('ml-IN')).toBe(true);
    expect(isTtsSupported('mr-IN')).toBe(true);
    expect(isTtsSupported('od-IN')).toBe(true);
    expect(isTtsSupported('pa-IN')).toBe(true);
    expect(isTtsSupported('ta-IN')).toBe(true);
    expect(isTtsSupported('te-IN')).toBe(true);
    expect(isTtsSupported('ne-IN')).toBe(false);
    expect(isTtsSupported('as-IN')).toBe(false);
  });
});
