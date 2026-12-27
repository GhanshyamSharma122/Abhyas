import { describe, expect, it } from 'vitest';
import { en } from '../i18n/en';
import {
  TUTOR_TARGET_LEVEL,
  skillPercent,
  tutorCanResume,
  tutorCanSubmit,
  tutorPhaseLabel,
  tutorStageStatus,
} from './tutor';

describe('tutor helpers', () => {
  it('maps levels 0..5 to bar percentages and clamps bad input', () => {
    expect(TUTOR_TARGET_LEVEL).toBe(4);
    expect([0, 1, 2, 3, 4, 5].map(skillPercent)).toEqual([0, 20, 40, 60, 80, 100]);
    expect(skillPercent(-2)).toBe(0);
    expect(skillPercent(9)).toBe(100);
    expect(skillPercent(Number.NaN)).toBe(0);
  });

  it('shows diagnostic, learning and final test as done, current or todo', () => {
    expect(tutorStageStatus('diagnostic', 'diagnostic')).toBe('current');
    expect(tutorStageStatus('diagnostic', 'learning')).toBe('todo');
    expect(tutorStageStatus('learning', 'diagnostic')).toBe('done');
    expect(tutorStageStatus('learning', 'learning')).toBe('current');
    expect(tutorStageStatus('learning', 'final_test')).toBe('todo');
    expect(tutorStageStatus('final_test', 'diagnostic')).toBe('done');
    expect(tutorStageStatus('final_test', 'final_test')).toBe('current');
    expect(tutorStageStatus('complete', 'diagnostic')).toBe('done');
    expect(tutorStageStatus('complete', 'final_test')).toBe('done');
  });

  it('labels every phase, with complete showing Final test completed', () => {
    expect(tutorPhaseLabel('diagnostic')).toBe('Diagnostic');
    expect(tutorPhaseLabel('learning')).toBe('Learning');
    expect(tutorPhaseLabel('final_test')).toBe('Final test');
    expect(tutorPhaseLabel('complete')).toBe('Final test completed');
  });

  it('only enables submitting a non-empty answer while idle', () => {
    expect(tutorCanSubmit('  ', false)).toBe(false);
    expect(tutorCanSubmit('Plants need sunlight', false)).toBe(true);
    expect(tutorCanSubmit('Plants need sunlight', true)).toBe(false);
  });

  it('only enables resume with a plausible saved state and not while busy', () => {
    expect(tutorCanResume('', false)).toBe(false);
    expect(tutorCanResume('  {"v":1}  ', false)).toBe(true);
    expect(tutorCanResume('{"v":1}', true)).toBe(false);
    expect(tutorCanResume(`{"v":1,"x":"${'a'.repeat(20000)}"}`, false)).toBe(false);
  });

  it('keeps the requested Socratic tutor copy and MIT credit exact', () => {
    expect(en.learn.socraticMode).toBe('Socratic tutor mode');
    expect(en.learn.socraticInfo).toBe(
      "Instead of lessons, the tutor asks you one question at a time. It checks what you know, tracks each subskill from 0 to 5, revisits old ones, and ends with a test. Based on Jane Street's socratic-tutor skill (MIT).",
    );
  });
});
