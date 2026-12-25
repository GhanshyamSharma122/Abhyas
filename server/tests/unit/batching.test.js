import { describe, it, expect } from 'vitest';
import { textPlan, topicPlan } from '../../src/utils/chunk.js';
import { sentences } from '../../src/utils/sentences.js';

function makeText(sentenceCount, sentenceBuilder) {
  const parts = [];
  for (let i = 1; i <= sentenceCount; i += 1) parts.push(sentenceBuilder(i));
  return parts.join(' ');
}

const short = (i) => `This is sentence number ${i}.`;
const medium = (i) => `Sentence number ${i} explains an important concept with enough detail and some extra padding words here.`;

describe('batching table (plan §22.1)', () => {
  it('quiz 10, 3000 chars, 30 sentences', () => {
    const text = makeText(30, medium);
    expect(text.length).toBeGreaterThanOrEqual(1500);
    const plan = textPlan('quiz', 10, text);
    expect(plan.batches).toBe(1);
    expect(plan.perBatch).toBe(10);
    expect(plan.chunkSizes).toEqual([30]);
    expect(plan.target).toBe(10);
  });

  it('quiz 50, 6000 chars, 40 sentences', () => {
    const text = makeText(40, (i) => `Sentence ${i} is part of a longer study text about science, history and policy with several extra words to reach the required size of the source document.`);
    expect(text.length).toBeGreaterThanOrEqual(4500);
    const plan = textPlan('quiz', 50, text);
    expect(plan.batches).toBe(5);
    expect(plan.perBatch).toBe(10);
    expect(plan.chunkSizes).toEqual([8, 8, 8, 8, 8]);
    expect(plan.target).toBe(50);
  });

  it('qna 50, 1000 chars, 8 sentences', () => {
    const text = makeText(8, medium);
    expect(text.length).toBeLessThan(1500);
    const plan = textPlan('qna', 50, text);
    expect(plan.batches).toBe(2);
    expect(plan.perBatch).toBe(5);
    expect(plan.chunkSizes).toEqual([4, 4]);
    expect(plan.target).toBe(10);
  });

  it('quiz 50, 1000 chars, 8 sentences', () => {
    const text = makeText(8, medium);
    const plan = textPlan('quiz', 50, text);
    expect(plan.batches).toBe(2);
    expect(plan.perBatch).toBe(10);
    expect(plan.chunkSizes).toEqual([4, 4]);
    expect(plan.target).toBe(20);
  });

  it('topic plan uses min(maxBatches, ceil(count / batch))', () => {
    const plan = topicPlan('quiz', 25, 'Mughal history');
    expect(plan.batches).toBe(3);
    expect(plan.perBatch).toBe(9);
    expect(plan.target).toBe(25);
    expect(plan.chunks).toEqual(['Mughal history', 'Mughal history', 'Mughal history']);
    expect(sentences('First one. Second one! Third?').length).toBe(3);
  });
});
