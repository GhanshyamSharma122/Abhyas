import { afterEach, describe, expect, it, vi } from 'vitest';
import { shuffle, shuffledOrder } from './shuffle';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('shuffle', () => {
  it('returns a permutation without changing the input', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = shuffle(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(out).toHaveLength(input.length);
    expect([...out].sort((a, b) => a - b)).toEqual(input);
  });

  it('follows Fisher-Yates with j = floor(random * (i + 1)) on a copy', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(shuffle([1, 2, 3, 4])).toEqual([2, 3, 4, 1]);
    expect(random).toHaveBeenCalledTimes(3);
  });

  it('handles empty and single-item arrays', () => {
    expect(shuffle([])).toEqual([]);
    expect(shuffle(['a'])).toEqual(['a']);
  });

  it('shuffledOrder returns a permutation of 0..length-1', () => {
    const order = shuffledOrder(5);
    expect([...order].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4]);
  });
});
