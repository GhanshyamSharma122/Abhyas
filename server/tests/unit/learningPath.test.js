import { describe, expect, it } from 'vitest';
import {
  LISTEN_TAP_PASS_CORRECT,
  PASS_SCORE,
  detectFastChanging,
  detectListenTap,
} from '../../src/services/learningPath.service.js';
import { createMockLlm } from '../../src/providers/llm/mock.js';
import { buildPathOutlinePrompt, buildPathStepPrompt } from '../../src/prompts/learningPath.js';
import { parseJsonObject } from '../../src/utils/json.js';

describe('learning path helpers', () => {
  it('detects alphabet and early-reader goals for listen-and-tap mode', () => {
    expect(detectListenTap('Hindi alphabet')).toBe(true);
    expect(detectListenTap('English phonics for early reader')).toBe(true);
    expect(detectListenTap('वर्णमाला सीखना')).toBe(true);
    expect(detectListenTap('Photosynthesis')).toBe(false);
    expect(detectListenTap('Indian Polity')).toBe(false);
  });

  it('detects fast-changing topics for out-of-date warning', () => {
    expect(detectFastChanging('Latest AI news 2026')).toBe(true);
    expect(detectFastChanging('India Union Budget tax rates')).toBe(true);
    expect(detectFastChanging('Photosynthesis')).toBe(false);
  });

  it('uses expected pass thresholds', () => {
    expect(PASS_SCORE).toBe(6);
    expect(LISTEN_TAP_PASS_CORRECT).toBe(2);
  });

  it('mock LLM returns valid 5-7 step outline and standard/listen_tap step payloads', async () => {
    const llm = createMockLlm();

    const outlineRes = await llm.generate({
      prompt: buildPathOutlinePrompt({ topic: 'Photosynthesis', level: 'new', language: 'en-IN' }),
    });
    const outline = parseJsonObject(outlineRes.text);
    expect(outline.mode).toBe('standard');
    expect(outline.steps.length).toBeGreaterThanOrEqual(5);
    expect(outline.steps.length).toBeLessThanOrEqual(7);

    const alphaOutlineRes = await llm.generate({
      prompt: buildPathOutlinePrompt({ topic: 'Hindi alphabet', level: 'new', language: 'hi-IN' }),
    });
    const alphaOutline = parseJsonObject(alphaOutlineRes.text);
    expect(alphaOutline.mode).toBe('listen_tap');

    const stepRes = await llm.generate({
      prompt: buildPathStepPrompt({
        topic: 'Photosynthesis',
        level: 'new',
        language: 'en-IN',
        stepTitle: 'Core foundations',
        stepGoal: 'Understand the basics',
        mode: 'standard',
      }),
    });
    const step = parseJsonObject(stepRes.text);
    expect(step.lesson.split(/\s+/).length).toBeLessThan(200);
    expect(step.example).toBeTruthy();
    expect(step.mcqs).toHaveLength(3);
    expect(step.keyPoints.length).toBeGreaterThanOrEqual(2);

    const tapStepRes = await llm.generate({
      prompt: buildPathStepPrompt({
        topic: 'Hindi alphabet',
        level: 'new',
        language: 'hi-IN',
        stepTitle: 'Letters',
        stepGoal: 'Recognize sounds',
        mode: 'listen_tap',
      }),
    });
    const tapStep = parseJsonObject(tapStepRes.text);
    expect(tapStep.mcqs).toHaveLength(3);
    expect(tapStep.mcqs[0].spokenText).toBeTruthy();
  });
});
