import { describe, it, expect } from 'vitest';
import { parseJsonArray, parseJsonObject } from '../../src/utils/json.js';
import { sentences } from '../../src/utils/sentences.js';
import { questionHash } from '../../src/utils/hash.js';

describe('JSON parsing (plan §22.1)', () => {
  it('parses fenced JSON with a trailing comma', () => {
    const text = '```json\n[{"question":"Q1","options":["a","b","c","d"],"correctIndex":0,},]\n```';
    const out = parseJsonArray(text);
    expect(out).toHaveLength(1);
    expect(out[0].question).toBe('Q1');
  });

  it('removes <think> blocks', () => {
    const text = '<think>hidden reasoning [not json]</think>```json\n[{"a":1}]\n```';
    expect(parseJsonArray(text)).toEqual([{ a: 1 }]);
  });

  it('parses JSON with raw newlines inside strings', () => {
    const text = '[{"question":"line one\nline two"}]';
    expect(parseJsonArray(text)[0].question).toBe('line one\nline two');
  });

  it('parses an object', () => {
    expect(parseJsonObject('prefix {"p0":0.5} suffix')).toEqual({ p0: 0.5 });
  });

  it('throws a clear error on garbage', () => {
    expect(() => parseJsonArray('no json here')).toThrow('Failed to parse model response as JSON');
  });
});

describe('sentences', () => {
  it('splits Hindi sentences on the danda', () => {
    expect(sentences('पहला वाक्य। दूसरा वाक्य।')).toEqual(['पहला वाक्य।', 'दूसरा वाक्य।']);
  });

  it('splits English sentences', () => {
    expect(sentences('First sentence. Second sentence! Third?')).toHaveLength(3);
  });
});

describe('question hash', () => {
  it('hashes equal questions equally', () => {
    expect(questionHash('  What IS  DNA? ')).toBe(questionHash('what is dna?'));
  });
});
