import { describe, it, expect } from 'vitest';
import { gradeFromProbabilities } from '../../src/services/grading.service.js';

const points = [{ text: 'p0', weight: 3 }, { text: 'p1', weight: 2 }, { text: 'p2', weight: 1 }];
const probs = [0.9, 0.5, 0.1];

describe('grading vectors (plan §22.1)', () => {
  it('lenient, no contradiction', () => {
    const g = gradeFromProbabilities(points, probs, 0.05, 'lenient');
    expect(g.score).toBe(8);
    expect(g.covered.length).toBe(2);
    expect(g.missing).toEqual(['p2']);
  });

  it('balanced, no contradiction', () => {
    const g = gradeFromProbabilities(points, probs, 0.05, 'balanced');
    expect(g.score).toBe(7);
    expect(g.covered.length).toBe(1);
  });

  it('strict, no contradiction', () => {
    const g = gradeFromProbabilities(points, probs, 0.05, 'strict');
    expect(g.score).toBe(7);
    expect(g.covered.length).toBe(1);
  });

  it('balanced with contradiction penalty', () => {
    const g = gradeFromProbabilities(points, probs, 0.8, 'balanced');
    expect(g.score).toBe(5);
    expect(g.covered.length).toBe(1);
    expect(g.penalty).toBe(2);
  });

  it('clamps at zero', () => {
    const g = gradeFromProbabilities(points, [0.1, 0.1, 0.1], 0.9, 'balanced');
    expect(g.score).toBe(0);
  });
});
