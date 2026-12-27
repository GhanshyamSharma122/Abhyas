import { describe, expect, it } from 'vitest';
import { REVIEW_INTERVALS_DAYS, nextReviewSchedule } from '../../src/services/today.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('spaced review schedule (1, 3, 7 days)', () => {
  it('defines 1, 3, 7 day intervals', () => {
    expect(REVIEW_INTERVALS_DAYS).toEqual([1, 3, 7]);
  });

  it('advances from stage 0 -> 1 (3d) -> 2 (7d) -> mastered', () => {
    const now = new Date('2026-12-27T00:00:00.000Z');

    const s1 = nextReviewSchedule(0, true, now);
    expect(s1.reviewStage).toBe(1);
    expect(s1.mastered).toBe(false);
    expect(s1.intervalDays).toBe(3);
    expect(s1.nextReviewAt.getTime() - now.getTime()).toBe(3 * DAY_MS);

    const s2 = nextReviewSchedule(1, true, now);
    expect(s2.reviewStage).toBe(2);
    expect(s2.mastered).toBe(false);
    expect(s2.intervalDays).toBe(7);
    expect(s2.nextReviewAt.getTime() - now.getTime()).toBe(7 * DAY_MS);

    const s3 = nextReviewSchedule(2, true, now);
    expect(s3.mastered).toBe(true);
    expect(s3.nextReviewAt).toBeNull();
  });

  it('resets to stage 0 (1 day) when forgotten', () => {
    const now = new Date('2026-12-27T00:00:00.000Z');
    const reset = nextReviewSchedule(2, false, now);
    expect(reset.reviewStage).toBe(0);
    expect(reset.mastered).toBe(false);
    expect(reset.intervalDays).toBe(1);
    expect(reset.nextReviewAt.getTime() - now.getTime()).toBe(1 * DAY_MS);
  });
});
