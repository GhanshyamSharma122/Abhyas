import type { TutorPhase } from '../types';
import { en } from '../i18n/en';

export const TUTOR_MAX_LEVEL = 5;
export const TUTOR_TARGET_LEVEL = 4;

export const TUTOR_STAGES: readonly Exclude<TutorPhase, 'complete'>[] = [
  'diagnostic',
  'learning',
  'final_test',
];

export type TutorStageStatus = 'done' | 'current' | 'todo';

/** Width of a skill bar as a percentage of the 0..5 scale. */
export function skillPercent(level: number): number {
  const safe = Number.isFinite(level) ? Math.max(0, Math.min(TUTOR_MAX_LEVEL, level)) : 0;
  return Math.round((safe / TUTOR_MAX_LEVEL) * 100);
}

/** Human label for the phase badge and stage list. */
export function tutorPhaseLabel(phase: TutorPhase): string {
  if (phase === 'complete') return en.tutor.stages.finalTestCompleted;
  if (phase === 'final_test') return en.tutor.stages.finalTest;
  if (phase === 'learning') return en.tutor.stages.learning;
  return en.tutor.stages.diagnostic;
}

/** Completed/current/upcoming state for one of the three visible stages. */
export function tutorStageStatus(phase: TutorPhase, stage: Exclude<TutorPhase, 'complete'>): TutorStageStatus {
  if (phase === 'complete') return 'done';
  const current = TUTOR_STAGES.indexOf(stage);
  const active = TUTOR_STAGES.indexOf(phase as Exclude<TutorPhase, 'complete'>);
  if (current < active) return 'done';
  if (current === active) return 'current';
  return 'todo';
}

/** Only trimmed, non-empty answers are sent to the tutor. */
export function tutorCanSubmit(answer: string, busy: boolean): boolean {
  return !busy && answer.trim().length > 0;
}

/** The saved state is a JSON object string; the server does the strict validation. */
export function tutorCanResume(state: string, busy: boolean): boolean {
  const trimmed = state.trim();
  return !busy && trimmed.length >= 2 && trimmed.length <= 20000;
}
