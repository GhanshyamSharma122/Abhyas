import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { API, expectErrorShape, registerAgent, startDb, stopDb } from '../helpers.js';
import { providers } from '../../src/providers/index.js';
import { UsageLog } from '../../src/models/UsageLog.js';
import { dayString } from '../../src/services/usage.service.js';

const SKILLS_EN = ['Core ideas', 'Key vocabulary', 'Applied examples', 'Common mistakes'];

beforeAll(async () => {
  await startDb();
});

afterAll(async () => {
  await stopDb();
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function startTutor(agent, overrides = {}) {
  const res = await agent.post(`${API}/tutor`).send({
    topic: 'Photosynthesis',
    level: 'new',
    language: 'en-IN',
    ...overrides,
  });
  expect(res.status).toBe(201);
  return res.body.data;
}

async function answer(agent, id, text, inputMode = 'typed') {
  return agent.post(`${API}/tutor/${id}/answer`).send({ answer: text, inputMode });
}

describe('Socratic tutor sessions API', () => {
  it('starts in the diagnostic phase with level-0 subskills and logs one daily AI use', async () => {
    const { agent } = await registerAgent('tutor-start@example.com');
    const me = await agent.get(`${API}/auth/me`);
    const userId = me.body.data.user.id;

    const started = await startTutor(agent);
    expect(started.phase).toBe('diagnostic');
    expect(started.completed).toBe(false);
    expect(started.skills).toHaveLength(4);
    expect(started.skills.map((s) => s.name)).toEqual(SKILLS_EN);
    expect(started.skills.every((s) => s.level === 0)).toBe(true);
    expect(started.overallPercent).toBe(0);
    expect(started.focus).toBe('Core ideas');
    expect(started.currentQuestion).toContain('?');
    expect(started.currentQuestion.match(/\?/g)).toHaveLength(1);
    expect(started.levelUps).toEqual([]);
    expect(started.weakAreas).toEqual([]);

    const saved = JSON.parse(started.state);
    expect(saved).toMatchObject({ v: 1, topic: 'Photosynthesis', phase: 'diagnostic', language: 'en-IN' });
    expect(saved.turns.length).toBeGreaterThanOrEqual(1);
    expect(saved).not.toHaveProperty('ownerId');

    expect(
      await UsageLog.countDocuments({ userId, task: 'tutor', counted: true }),
    ).toBe(1);

    const list = await agent.get(`${API}/tutor`);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]).toMatchObject({
      id: started.id,
      topic: 'Photosynthesis',
      phase: 'diagnostic',
      skillCount: 4,
      overallPercent: 0,
      completed: false,
    });

    const fetched = await agent.get(`${API}/tutor/${started.id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.id).toBe(started.id);
    expect(fetched.body.data.currentQuestion).toBe(started.currentQuestion);

    const bad = await agent.post(`${API}/tutor`).send({ topic: 'x', language: 'en-IN' });
    expect(bad.status).toBe(422);
    expectErrorShape(bad, 422, 'VALIDATION_ERROR');
    const unknown = await agent.post(`${API}/tutor`).send({
      topic: 'Photosynthesis',
      language: 'en-IN',
      extra: true,
    });
    expect(unknown.status).toBe(422);
  });

  it('isolates sessions per user and returns 404 for other users or malformed ids', async () => {
    const { agent } = await registerAgent('tutor-owner@example.com');
    const { agent: other } = await registerAgent('tutor-other@example.com');
    const started = await startTutor(agent);

    for (const res of [
      await other.get(`${API}/tutor/${started.id}`),
      await answer(other, started.id, 'A stolen answer'),
      await other.post(`${API}/tutor/${started.id}/command`).send({ command: 'harder' }),
      await other.delete(`${API}/tutor/${started.id}`),
    ]) {
      expect(res.status).toBe(404);
      expectErrorShape(res, 404, 'NOT_FOUND');
    }

    const otherList = await other.get(`${API}/tutor`);
    expect(otherList.body.data).toEqual([]);

    const malformed = await agent.get(`${API}/tutor/not-an-object-id`);
    expect(malformed.status).toBe(404);
    expectErrorShape(malformed, 404, 'NOT_FOUND');

    const own = await agent.get(`${API}/tutor/${started.id}`);
    expect(own.status).toBe(200);

    const del = await agent.delete(`${API}/tutor/${started.id}`);
    expect(del.status).toBe(204);
    expect((await agent.get(`${API}/tutor/${started.id}`)).status).toBe(404);
    expect((await agent.delete(`${API}/tutor/${started.id}`)).status).toBe(404);
  });

  it('enforces earned levels: prompted-only checks do not raise, then two checks including unprompted do', async () => {
    const { agent } = await registerAgent('tutor-levels@example.com');
    const started = await startTutor(agent);

    const told = await agent.post(`${API}/tutor/${started.id}/command`).send({
      command: 'just_tell_me',
    });
    expect(told.status).toBe(200);
    expect(told.body.data.pendingPrompted).toBe(true);
    expect(told.body.data.phase).toBe('diagnostic');
    expect(told.body.data.skills.every((s) => s.level === 0)).toBe(true);
    expect(told.body.data.currentQuestion.match(/\?/g)).toHaveLength(1);

    // After "just tell me" the next answer is a prompted check: one check, no level rise.
    const prompted = await answer(agent, started.id, 'Plants make food using sunlight.', 'voice');
    expect(prompted.status).toBe(200);
    expect(prompted.body.data.pendingPrompted).toBe(false);
    expect(prompted.body.data.diagnosticAnswers).toBe(1);
    expect(prompted.body.data.skills.every((s) => s.level === 0)).toBe(true);
    expect(prompted.body.data.levelUps).toEqual([]);
    expect(
      prompted.body.data.skills.every((s) => s.checks === 1 && s.unprompted === 0),
    ).toBe(true);

    // Normal unprompted answer is the second check: levels rise by 1, not more.
    const unprompted = await answer(agent, started.id, 'It happens in the chloroplast.', 'typed');
    expect(unprompted.status).toBe(200);
    expect(unprompted.body.data.diagnosticAnswers).toBe(2);
    expect(unprompted.body.data.phase).toBe('diagnostic');
    expect(unprompted.body.data.skills.every((s) => s.level === 1)).toBe(true);
    expect(unprompted.body.data.skills.every((s) => s.checks === 0 && s.unprompted === 0)).toBe(true);
    expect(unprompted.body.data.levelUps).toHaveLength(4);
    expect(unprompted.body.data.levelUps[0]).toMatchObject({ name: 'Core ideas', from: 0, to: 1 });
    expect(unprompted.body.data.overallPercent).toBe(20);

    // Third diagnostic answer completes the diagnostic; learning starts without a rise.
    const learning = await answer(agent, started.id, 'Glucose and oxygen are made.', 'photo');
    expect(learning.status).toBe(200);
    expect(learning.body.data.phase).toBe('learning');
    expect(learning.body.data.diagnosticAnswers).toBe(3);
    expect(learning.body.data.skills.every((s) => s.level === 1)).toBe(true);
    expect(learning.body.data.levelUps).toEqual([]);
    expect(learning.body.data.currentQuestion).toContain('?');

    // Commands adjust the question without counting as checks or averages.
    const before = learning.body.data.skills;
    const harder = await agent.post(`${API}/tutor/${started.id}/command`).send({ command: 'harder' });
    expect(harder.status).toBe(200);
    expect(harder.body.data.phase).toBe('learning');
    expect(harder.body.data.currentQuestion.toLowerCase()).toContain('harder question');
    expect(harder.body.data.skills).toEqual(before);
    expect(harder.body.data.levelUps).toEqual([]);
    expect(harder.body.data.currentQuestion.match(/\?/g)).toHaveLength(1);

    const easier = await agent.post(`${API}/tutor/${started.id}/command`).send({ command: 'easier' });
    expect(easier.status).toBe(200);
    expect(easier.body.data.currentQuestion.toLowerCase()).toContain('simpler');
    expect(easier.body.data.skills).toEqual(before);

    const invalidCommand = await agent.post(`${API}/tutor/${started.id}/command`).send({
      command: 'skip',
    });
    expect(invalidCommand.status).toBe(422);
    const emptyAnswer = await answer(agent, started.id, '   ');
    expect(emptyAnswer.status).toBe(422);
    const badMode = await agent
      .post(`${API}/tutor/${started.id}/answer`)
      .send({ answer: 'Valid answer', inputMode: 'telepathy' });
    expect(badMode.status).toBe(422);
  });

  it('retries a bad model reply once, accepts a valid second reply, then completes a full session and resumes state', async () => {
    const { agent } = await registerAgent('tutor-full@example.com');
    const started = await startTutor(agent);
    const mock = providers.llm.generate;

    const spy = vi
      .spyOn(providers.llm, 'generate')
      .mockResolvedValueOnce({ text: '' })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          message: 'What else do you know about photosynthesis?',
          phase: 'diagnostic',
          skills: SKILLS_EN.map((name) => ({ name, level: 1 })),
          focus: 'Core ideas',
        }),
      });
    const retried = await answer(agent, started.id, 'Plants turn light into food.', 'typed');
    expect(retried.status).toBe(200);
    expect(spy).toHaveBeenCalledTimes(2);
    expect(retried.body.data.diagnosticAnswers).toBe(1);
    expect(retried.body.data.skills.every((s) => s.level === 0)).toBe(true);
    expect(retried.body.data.skills.every((s) => s.checks === 1)).toBe(true);
    expect(retried.body.data.turns).toHaveLength(3);
    spy.mockRestore();
    expect(typeof mock).toBe('function');

    // Second answer rises to level 1; then continue the short mock session to completion.
    let session = (await answer(agent, started.id, 'It uses sunlight, water and carbon dioxide.')).body.data;
    expect(session.skills.every((s) => s.level === 1)).toBe(true);
    expect(session.levelUps).toHaveLength(4);

    // Third answer -> learning.
    session = (await answer(agent, started.id, 'It produces glucose and oxygen.')).body.data;
    expect(session.phase).toBe('learning');

    let guard = 0;
    while (session.phase !== 'complete' && guard < 15) {
      const next = await answer(agent, started.id, `My explanation number ${guard + 1} of photosynthesis.`);
      expect(next.status).toBe(200);
      session = next.body.data;
      guard += 1;
    }
    expect(guard).toBeLessThanOrEqual(15);
    expect(session.phase).toBe('complete');
    expect(session.completed).toBe(true);
    expect(session.finalTestAnswers).toBeGreaterThanOrEqual(1);
    expect(session.skills.every((s) => s.level >= 4)).toBe(true);
    expect(session.currentQuestion).not.toContain('?');
    expect(session.currentQuestion.toLowerCase()).toContain('well done');
    expect(session.weakAreas.length).toBe(4);
    expect(session.weakAreas.every((a) => typeof a.name === 'string' && a.level >= 4)).toBe(true);
    expect(session.levelUps).toEqual([]);

    // Complete sessions reject further answers and commands.
    const afterComplete = await answer(agent, started.id, 'Another answer');
    expect(afterComplete.status).toBe(422);
    const commandAfterComplete = await agent
      .post(`${API}/tutor/${started.id}/command`)
      .send({ command: 'harder' });
    expect(commandAfterComplete.status).toBe(422);

    // Saved state contains only the last 6 turns and resumes as a new owned session.
    const saved = JSON.parse(session.state);
    expect(saved.turns.length).toBeLessThanOrEqual(6);
    expect(saved.turns.length).toBeGreaterThan(0);
    expect(saved.skills.every((s) => typeof s.checks === 'number' && typeof s.unprompted === 'number')).toBe(true);
    expect(saved).not.toHaveProperty('ownerId');

    const resumed = await agent.post(`${API}/tutor/resume`).send({ state: session.state });
    expect(resumed.status).toBe(201);
    expect(resumed.body.data.id).not.toBe(session.id);
    expect(resumed.body.data).toMatchObject({
      topic: 'Photosynthesis',
      phase: 'complete',
      completed: true,
      overallPercent: session.overallPercent,
      language: 'en-IN',
    });
    expect(resumed.body.data.skills.map((s) => s.level)).toEqual(session.skills.map((s) => s.level));
    expect(resumed.body.data.currentQuestion).toBe(session.currentQuestion);

    const original = await agent.get(`${API}/tutor/${started.id}`);
    expect(original.body.data.phase).toBe('complete');

    const list = await agent.get(`${API}/tutor`);
    expect(list.body.data).toHaveLength(2);

    // Resume always belongs to the caller: another user gets their own copy.
    const { agent: other } = await registerAgent('tutor-resume-other@example.com');
    const otherResumed = await other.post(`${API}/tutor/resume`).send({ state: session.state });
    expect(otherResumed.status).toBe(201);
    expect((await other.get(`${API}/tutor/${resumed.body.data.id}`)).status).toBe(404);
    expect((await other.get(`${API}/tutor/${otherResumed.body.data.id}`)).status).toBe(200);

    // Invalid or tampered saved states are rejected.
    expect((await agent.post(`${API}/tutor/resume`).send({ state: 'not json' })).status).toBe(422);
    expect(
      (await agent.post(`${API}/tutor/resume`).send({ state: JSON.stringify({ ...saved, v: 2 }) })).status,
    ).toBe(422);
    expect(
      (await agent.post(`${API}/tutor/resume`).send({ state: JSON.stringify({ ...saved, ownerId: 'x' }) })).status,
    ).toBe(422);
    expect(
      (await agent.post(`${API}/tutor/resume`).send({ state: JSON.stringify({ ...saved, skills: [{ name: 'A', level: 0 }, { name: 'a', level: 1 }] }) })).status,
    ).toBe(422);
    expect((await agent.post(`${API}/tutor/resume`).send({ state: 'x'.repeat(20001) })).status).toBe(422);
  });

  it('fails with 502 "Try again" after two bad replies and leaves the saved session and answer untouched', async () => {
    const { agent } = await registerAgent('tutor-retry@example.com');
    const me = await agent.get(`${API}/auth/me`);
    const userId = me.body.data.user.id;
    const started = await startTutor(agent);

    const spy = vi.spyOn(providers.llm, 'generate').mockResolvedValue({ text: 'not valid json' });
    const failed = await answer(agent, started.id, 'My precious answer must stay in the box', 'voice');
    expect(failed.status).toBe(502);
    expectErrorShape(failed, 502, 'AI_UNAVAILABLE');
    expect(failed.body.error.message).toBe('Try again');
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy.mock.calls[0][0].inputMode).toBeUndefined();
    expect(spy.mock.calls[0][0].maxTokens).toBe(4096);
    expect(spy.mock.calls[0][0].interactive).toBe(true);

    const unchanged = await agent.get(`${API}/tutor/${started.id}`);
    expect(unchanged.status).toBe(200);
    expect(unchanged.body.data.phase).toBe('diagnostic');
    expect(unchanged.body.data.diagnosticAnswers).toBe(0);
    expect(unchanged.body.data.turns).toHaveLength(1);
    expect(unchanged.body.data.skills.every((s) => s.level === 0 && s.checks === 0)).toBe(true);
    expect(JSON.stringify(unchanged.body.data)).not.toContain('My precious answer');

    // The failed action still counts once toward the daily AI limit (start + failed answer).
    expect(await UsageLog.countDocuments({ userId, task: 'tutor', counted: true })).toBe(2);
  });

  it('enforces the daily AI limit on start, answer and command with 429 DAILY_LIMIT', async () => {
    const { agent } = await registerAgent('tutor-limit@example.com');
    const me = await agent.get(`${API}/auth/me`);
    const userId = me.body.data.user.id;
    const started = await startTutor(agent);

    await UsageLog.insertMany(
      Array.from({ length: 200 }, () => ({
        userId,
        day: dayString(),
        provider: 'test',
        task: 'generate',
        units: 1,
        estimatedCost: 0,
        counted: true,
      })),
    );

    const limitStart = await agent.post(`${API}/tutor`).send({
      topic: 'Photosynthesis',
      level: 'new',
      language: 'en-IN',
    });
    expect(limitStart.status).toBe(429);
    expectErrorShape(limitStart, 429, 'DAILY_LIMIT');

    const limitAnswer = await answer(agent, started.id, 'An answer within limits?');
    expect(limitAnswer.status).toBe(429);
    expectErrorShape(limitAnswer, 429, 'DAILY_LIMIT');

    const limitCommand = await agent.post(`${API}/tutor/${started.id}/command`).send({
      command: 'easier',
    });
    expect(limitCommand.status).toBe(429);
    expectErrorShape(limitCommand, 429, 'DAILY_LIMIT');

    const unchanged = await agent.get(`${API}/tutor/${started.id}`);
    expect(unchanged.body.data.turns).toHaveLength(1);
    expect(unchanged.body.data.diagnosticAnswers).toBe(0);
  });
});
