import type { Language } from '../types';
import { request } from './http';

export type TodayDueItem = {
  id: string;
  kind: 'mistake' | 'missed_point';
  title: string;
  detail: string;
  language?: Language;
  reviewStage: number;
  dueAt: string;
};

export type TodaySummary = {
  streakDays: number;
  dueItems: TodayDueItem[];
  nextPathStep: {
    pathId: string;
    topic: string;
    language: Language;
    stepIndex: number;
    stepTitle: string;
    stepGoal: string;
  } | null;
};

export type TodayReviewResult = {
  id: string;
  kind: 'mistake' | 'missed_point';
  mastered: boolean;
  reviewStage: number;
  intervalDays: number | null;
  nextReviewAt: string | null;
};

export function getToday(): Promise<TodaySummary> {
  return request<TodaySummary>('/today');
}

export function reviewTodayItem(input: {
  id: string;
  kind: 'mistake' | 'missed_point';
  remembered: boolean;
}): Promise<TodayReviewResult> {
  return request<TodayReviewResult>('/today/review', { method: 'POST', body: input });
}
