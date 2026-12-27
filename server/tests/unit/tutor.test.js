import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  TUTOR_MIN_CHECKS,
  TUTOR_MIN_DIAGNOSTIC_ANSWERS,
  TUTOR_TARGET_LEVEL,
  applyTutorReply,
  countQuestions,
  initTutorState,
  messageRespectsOneQuestion,
  overallPercent,
  weakAreas,
} from '../../src/services/tutorRules.js';
import {
  parseAndValidateReply,
  requestTutorReply,
} from '../../src/services/tutor.service.js';
import {
  buildTutorPrompt,
  buildTutorSystemPrompt,
  SKILL_MD,
} from '../../src/prompts/socraticTutor.js';
import { createMockLlm } from '../../src/providers/llm/mock.js';
import { providers } from '../../src/providers/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = path.resolve(__dirname, '../../src/skills/socratic-tutor');

function sha256(file) {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function baseState(overrides = {}) {
  return {
    topic: 'Photosynthesis',
    level: 'new',
    language: 'en-IN',
    phase: 'diagnostic',
    focus: 'Core ideas',
    skills: [
      { name: 'Core ideas', level: 0, checks: 0, unprompted: 0 },
      { name: 'Examples', level: 0, checks: 0, unprompted: 0 },
    ],
    diagnosticAnswers: 0,
    finalTestAnswers: 0,
    pendingPrompted: false,
    ...overrides,
  };
}

function reply(overrides = {}) {
  return {
    message: 'What do you already know about photosynthesis?',
    phase: 'diagnostic',
    skills: [
      { name: 'Core ideas', level: 0 },
      { name: 'Examples', level: 0 },
    ],
    focus: 'Core ideas',
    ...overrides,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Socratic tutor skill files', () => {
  it('copies SKILL.md and LICENSE.md unchanged from Jane Street agent_skills', () => {
    expect(sha256(path.join(SKILL_DIR, 'SKILL.md'))).toBe(
      '9190b68440ad99be4d865c63b87939f23a362efac0776c5a67c93d1498bb5e37',
    );
    expect(sha256(path.join(SKILL_DIR, 'LICENSE.md'))).toBe(
      '92cd3e89e1331afd684eef3d4e98c3e53259f572cc57667b63da223f61ecbc84',
    );
    const license = fs.readFileSync(path.join(SKILL_DIR, 'LICENSE.md'), 'utf8');
    expect(license).toContain('Jane Street Group, LLC');
    expect(license).toContain('MIT');
  });

  it('loads SKILL.md as the system prompt with a separate app addendum', () => {
    const system = buildTutorSystemPrompt({ language: 'hi-IN' });
    expect(system.startsWith(SKILL_MD)).toBe(true);
    expect(system).toContain('APP ADDENDUM');
    expect(system).toContain('Hindi');
    expect(system).toContain('"phase"');
    expect(system).toContain('"skills"');
    expect(system).toContain('never emit ASCII bars');
    expect(system).toContain('one question mark');
    expect(system).toContain('2 separate successful checks');
    expect(system).toContain('lowest-level stored subskills');
  });

  it('puts saved state, recent turns and the answer in labelled data blocks', () => {
    const prompt = buildTutorPrompt({
      task: 'answer',
      state: baseState(),
      recentTurns: [{ role: 'tutor', content: 'First question?', phase: 'diagnostic' }],
      answer: 'It makes food',
      inputMode: 'voice',
    });
    expect(prompt).toContain('<STATE>');
    expect(prompt).toContain('<RECENT_TURNS>');
    expect(prompt).toContain('<ANSWER>');
    expect(prompt).toContain('Tutor [diagnostic]: First question?');
    expect(prompt).toContain('The student answered by voice:');
    expect(prompt).toContain('It makes food');
  });
});

describe('Socratic tutor pure rules', () => {
  it('counts English, full-width and Arabic question marks and enforces one per turn', () => {
    expect(countQuestions('Why? How?')).toBe(2);
    expect(countQuestions('क्यों？')).toBe(1);
    expect(messageRespectsOneQuestion('Why is that?', 'learning')).toBe(true);
    expect(messageRespectsOneQuestion('Why is that? And how?', 'learning')).toBe(false);
    expect(messageRespectsOneQuestion('No question here.', 'learning')).toBe(false);
    expect(messageRespectsOneQuestion('You passed. Weak area: Core ideas.', 'complete')).toBe(true);
    expect(messageRespectsOneQuestion('You passed. Next?', 'complete')).toBe(false);
  });

  it('initialises diagnostic state at level 0 even if the model suggests otherwise', () => {
    const initial = initTutorState(
      reply({
        phase: 'learning',
        skills: [
          { name: 'Core ideas', level: 4 },
          { name: 'Examples', level: 2 },
        ],
      }),
    );
    expect(initial.phase).toBe('diagnostic');
    expect(initial.skills.map((s) => s.level)).toEqual([0, 0]);
    expect(initial.skills.every((s) => s.checks === 0 && s.unprompted === 0)).toBe(true);
    expect(initial.focus).toBe('Core ideas');
  });

  it('gates learning behind 3 diagnostic answers and never returns to diagnostic', () => {
    const s = baseState();
    const blocked = applyTutorReply(s, reply({ phase: 'learning' }));
    expect(blocked.state.phase).toBe('diagnostic');
    expect(blocked.state.diagnosticAnswers).toBe(1);

    const ready = baseState({ diagnosticAnswers: TUTOR_MIN_DIAGNOSTIC_ANSWERS - 1 });
    const toLearning = applyTutorReply(ready, reply({ phase: 'learning' }));
    expect(toLearning.state.phase).toBe('learning');
    expect(toLearning.state.diagnosticAnswers).toBe(3);

    const noBack = applyTutorReply(
      baseState({ phase: 'learning', skills: s.skills.map((x) => ({ ...x, level: 2 })) }),
      reply({ phase: 'diagnostic', skills: [{ name: 'Core ideas', level: 2 }, { name: 'Examples', level: 2 }] }),
    );
    expect(noBack.state.phase).toBe('learning');
  });

  it('enters final_test only when every subskill is at target level 4', () => {
    const low = applyTutorReply(
      baseState({
        phase: 'learning',
        skills: [
          { name: 'Core ideas', level: 4, checks: 0, unprompted: 0 },
          { name: 'Examples', level: 3, checks: 0, unprompted: 0 },
        ],
      }),
      reply({
        phase: 'final_test',
        skills: [{ name: 'Core ideas', level: 4 }, { name: 'Examples', level: 4 }],
      }),
    );
    expect(low.state.phase).toBe('learning');
    // The check that brought Examples to 3 (below target 4) did not jump to final_test.
    expect(low.state.skills[1].level).toBe(3);

    const high = applyTutorReply(
      baseState({
        phase: 'learning',
        skills: [
          { name: 'Core ideas', level: 4, checks: 0, unprompted: 0 },
          { name: 'Examples', level: 4, checks: 0, unprompted: 0 },
        ],
      }),
      reply({
        phase: 'final_test',
        skills: [{ name: 'Core ideas', level: 4 }, { name: 'Examples', level: 4 }],
      }),
    );
    expect(high.state.phase).toBe('final_test');
    expect(TUTOR_TARGET_LEVEL).toBe(4);
  });

  it('completes only from final_test after a final answer and returns to learning when below target', () => {
    const finalReady = baseState({
      phase: 'final_test',
      skills: [
        { name: 'Core ideas', level: 4, checks: 0, unprompted: 0 },
        { name: 'Examples', level: 4, checks: 0, unprompted: 0 },
      ],
    });
    const done = applyTutorReply(
      finalReady,
      reply({
        phase: 'complete',
        message: 'You passed. Weak areas: Core ideas.',
        skills: [{ name: 'Core ideas', level: 4 }, { name: 'Examples', level: 4 }],
      }),
    );
    expect(done.state.phase).toBe('complete');
    expect(done.state.finalTestAnswers).toBe(1);
    expect(weakAreas(done.state.skills, done.state.phase)).toEqual([
      { name: 'Core ideas', level: 4 },
      { name: 'Examples', level: 4 },
    ]);

    const failed = applyTutorReply(finalReady, {
      ...reply({ phase: 'learning', skills: [{ name: 'Core ideas', level: 4 }, { name: 'Examples', level: 3 }] }),
    });
    expect(failed.state.phase).toBe('learning');
    expect(failed.state.skills[1].level).toBe(3);
  });

  it('raises a level by 1 only after 2 checks including one unprompted', () => {
    const first = applyTutorReply(
      baseState({ skills: [{ name: 'Core ideas', level: 0, checks: 0, unprompted: 0 }, { name: 'Examples', level: 0, checks: 0, unprompted: 0 }] }),
      reply({ skills: [{ name: 'Core ideas', level: 1 }, { name: 'Examples', level: 0 }] }),
    );
    expect(first.state.skills[0]).toMatchObject({ level: 0, checks: 1, unprompted: 1 });
    expect(first.levelUps).toEqual([]);

    const second = applyTutorReply(first.state, reply({ skills: [{ name: 'Core ideas', level: 1 }, { name: 'Examples', level: 0 }] }));
    expect(second.state.skills[0]).toMatchObject({ level: 1, checks: 0, unprompted: 0 });
    expect(second.levelUps).toEqual([{ name: 'Core ideas', from: 0, to: 1 }]);

    // A proposal to jump two levels still only raises by one.
    const jump = applyTutorReply(
      second.state,
      reply({ skills: [{ name: 'Core ideas', level: 4 }, { name: 'Examples', level: 0 }] }),
    );
    expect(jump.state.skills[0].level).toBe(1);
    expect(TUTOR_MIN_CHECKS).toBe(2);
  });

  it('does not raise a level on prompted-only checks, and allows two prompted checks to wait for an unprompted one', () => {
    const prompted = applyTutorReply(
      baseState({
        pendingPrompted: true,
        skills: [{ name: 'Core ideas', level: 0, checks: 0, unprompted: 0 }, { name: 'Examples', level: 0, checks: 0, unprompted: 0 }],
      }),
      reply({ skills: [{ name: 'Core ideas', level: 1 }, { name: 'Examples', level: 0 }] }),
    );
    expect(prompted.state.skills[0]).toMatchObject({ level: 0, checks: 1, unprompted: 0 });
    expect(prompted.state.pendingPrompted).toBe(false);

    const stillPrompted = applyTutorReply(
      { ...prompted.state, pendingPrompted: true },
      reply({ skills: [{ name: 'Core ideas', level: 1 }, { name: 'Examples', level: 0 }] }),
    );
    expect(stillPrompted.state.skills[0]).toMatchObject({ level: 0, checks: 2, unprompted: 0 });
    expect(stillPrompted.levelUps).toEqual([]);

    const unprompted = applyTutorReply(
      stillPrompted.state,
      reply({ skills: [{ name: 'Core ideas', level: 1 }, { name: 'Examples', level: 0 }] }),
    );
    expect(unprompted.state.skills[0]).toMatchObject({ level: 1, checks: 0, unprompted: 0 });
  });

  it('lowers by at most one on a wrong answer and clears pending checks', () => {
    const lowered = applyTutorReply(
      baseState({
        phase: 'learning',
        skills: [
          { name: 'Core ideas', level: 4, checks: 1, unprompted: 1 },
          { name: 'Examples', level: 4, checks: 0, unprompted: 0 },
        ],
      }),
      reply({ phase: 'learning', skills: [{ name: 'Core ideas', level: 0 }, { name: 'Examples', level: 4 }] }),
    );
    expect(lowered.state.skills[0]).toMatchObject({ level: 3, checks: 0, unprompted: 0 });
    expect(lowered.state.phase).toBe('learning');
  });

  it('commands never count as checks and just tell me makes the next answer prompted', () => {
    const commandState = baseState({ phase: 'learning' });
    const harder = applyTutorReply(commandState, reply({ phase: 'learning', skills: [{ name: 'Core ideas', level: 5 }, { name: 'Examples', level: 5 }] }), {
      mode: 'command',
      command: 'harder',
    });
    expect(harder.state.skills[0]).toMatchObject({ level: 0, checks: 0, unprompted: 0 });

    const tellMe = applyTutorReply(commandState, reply({ phase: 'learning' }), {
      mode: 'command',
      command: 'just_tell_me',
    });
    expect(tellMe.state.pendingPrompted).toBe(true);

    const nextAnswer = applyTutorReply(tellMe.state, reply({ phase: 'learning', skills: [{ name: 'Core ideas', level: 1 }, { name: 'Examples', level: 0 }] }));
    expect(nextAnswer.state.skills[0]).toMatchObject({ checks: 1, unprompted: 0 });
    expect(nextAnswer.state.pendingPrompted).toBe(false);
  });

  it('computes overall percent and exposes weak areas only when complete', () => {
    const skills = [
      { name: 'A', level: 4 },
      { name: 'B', level: 2 },
      { name: 'C', level: 5 },
    ];
    expect(overallPercent(skills)).toBe(73);
    expect(overallPercent([])).toBe(0);
    expect(weakAreas(skills, 'final_test')).toEqual([]);
    expect(weakAreas(skills, 'complete')).toEqual([
      { name: 'B', level: 2 },
      { name: 'A', level: 4 },
      { name: 'C', level: 5 },
    ]);
  });
});

describe('Socratic tutor reply validation and retry', () => {
  it('rejects empty, malformed, wrong-shape, changed-name and multi-question replies', () => {
    expect(() => parseAndValidateReply('', { start: true })).toThrow('Empty tutor reply');
    expect(() => parseAndValidateReply('not json', { start: true })).toThrow();
    expect(() =>
      parseAndValidateReply(JSON.stringify({ ...reply(), extra: 'nope' }), { start: true }),
    ).toThrow();
    expect(() =>
      parseAndValidateReply(
        JSON.stringify(reply({ message: 'Q1? Q2?' })),
        { start: true },
      ),
    ).toThrow();
    const stored = [{ name: 'Core ideas', level: 0 }, { name: 'Examples', level: 0 }];
    expect(() =>
      parseAndValidateReply(
        JSON.stringify(reply({ skills: [{ name: 'Renamed', level: 0 }, { name: 'Examples', level: 0 }] })),
        { storedSkills: stored },
      ),
    ).toThrow('Subskill list changed');
  });

  it('checks the one-question rule against the server-enforced phase, not the proposed phase', () => {
    const state = baseState({ phase: 'learning' });
    const stored = state.skills.map(({ name, level }) => ({ name, level }));
    // Model claims complete while subskills are at 0, so server keeps learning:
    // a no-question summary must be rejected.
    expect(() =>
      parseAndValidateReply(
        JSON.stringify(
          reply({
            phase: 'complete',
            message: 'You finished. Weak area: Core ideas.',
            skills: [{ name: 'Core ideas', level: 0 }, { name: 'Examples', level: 0 }],
          }),
        ),
        { storedSkills: stored, currentState: state },
      ),
    ).toThrow('one question per turn');
  });

  it('accepts bookkeeping counters echoed inside skills but strips them', () => {
    const parsed = parseAndValidateReply(
      JSON.stringify(
        reply({
          skills: [
            { name: 'Core ideas', level: 1, checks: 1, unprompted: 0 },
            { name: 'Examples', level: 0, checks: 0, unprompted: 0 },
          ],
        }),
      ),
      { start: true },
    );
    expect(parsed.skills).toEqual([
      { name: 'Core ideas', level: 1 },
      { name: 'Examples', level: 0 },
    ]);
  });

  it('accepts the English and Hindi mock tutor replies as valid JSON', async () => {
    const llm = createMockLlm();
    for (const language of ['en-IN', 'hi-IN']) {
      const startPrompt = buildTutorPrompt({
        task: 'start',
        state: { ...baseState({ language }), skills: [] },
      });
      const startOut = await llm.generate({ prompt: startPrompt });
      const start = parseAndValidateReply(startOut.text, { start: true });
      expect(start.phase).toBe('diagnostic');
      expect(start.skills.length).toBeGreaterThanOrEqual(1);
      expect(countQuestions(start.message)).toBe(1);

      const state = baseState({
        language,
        phase: 'learning',
        skills: start.skills.map((s) => ({ ...s, checks: 0, unprompted: 0 })),
      });
      const answerPrompt = buildTutorPrompt({
        task: 'answer',
        state,
        recentTurns: [{ role: 'tutor', content: start.message, phase: 'diagnostic' }],
        answer: language === 'hi-IN' ? 'प्रकाश संश्लेषण से भोजन बनता है' : 'Plants make food using sunlight',
      });
      const answerOut = await llm.generate({ prompt: answerPrompt });
      const answer = parseAndValidateReply(answerOut.text, {
        storedSkills: state.skills.map(({ name, level }) => ({ name, level })),
        currentState: state,
      });
      expect(answer.phase).toBe('learning');
      expect(answer.message.length).toBeGreaterThan(0);
    }
  });

  it('retries once on a bad reply and returns the second valid reply', async () => {
    const spy = vi
      .spyOn(providers.llm, 'generate')
      .mockResolvedValueOnce({ text: '' })
      .mockResolvedValueOnce({ text: JSON.stringify(reply()) });
    const out = await requestTutorReply({
      system: 'sys',
      prompt: 'prompt',
      userId: 'user',
      start: true,
    });
    expect(spy).toHaveBeenCalledTimes(2);
    expect(out.message).toBe(reply().message);
    expect(spy.mock.calls[0][0].maxTokens).toBe(4096);
    expect(spy.mock.calls[0][0].prompt).not.toContain('CORRECTION:');
    expect(spy.mock.calls[1][0].prompt).toContain('CORRECTION:');
  });

  it('fails with 502 AI_UNAVAILABLE "Try again" after two invalid replies', async () => {
    const spy = vi.spyOn(providers.llm, 'generate').mockResolvedValue({ text: '{broken' });
    await expect(
      requestTutorReply({ system: 'sys', prompt: 'prompt', userId: 'user', start: true }),
    ).rejects.toMatchObject({
      status: 502,
      code: 'AI_UNAVAILABLE',
      message: 'Try again',
    });
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
