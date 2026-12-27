import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { registerAgent, startDb, stopDb } from '../helpers.js';

beforeAll(async () => {
  await startDb();
});

afterAll(async () => {
  await stopDb();
});

describe('learning paths API', () => {
  it('creates a path, lazily generates a step, grades explain-it-back, and isolates users', async () => {
    const { agent } = await registerAgent('path-a@example.com');
    const { agent: otherAgent } = await registerAgent('path-b@example.com');

    const created = await agent.post('/api/v1/paths').send({
      topic: 'Latest AI news 2026',
      level: 'new',
      language: 'en-IN',
    });
    expect(created.status).toBe(201);
    const pathId = created.body.data.id;
    expect(created.body.data.fastChanging).toBe(true);
    expect(created.body.data.steps.length).toBeGreaterThanOrEqual(5);
    expect(created.body.data.steps[0].generated).toBe(false);

    // Other user gets 404
    const forbidden = await otherAgent.get(`/api/v1/paths/${pathId}`);
    expect(forbidden.status).toBe(404);

    // Open step 0 generates it lazily
    const opened = await agent.post(`/api/v1/paths/${pathId}/steps/0/open`);
    expect(opened.status).toBe(200);
    expect(opened.body.data.step.generated).toBe(true);
    expect(opened.body.data.step.mcqs).toHaveLength(3);

    // Re-opening is cached (no regeneration needed)
    const reopened = await agent.post(`/api/v1/paths/${pathId}/steps/0/open`);
    expect(reopened.status).toBe(200);
    expect(reopened.body.data.step.lesson).toBe(opened.body.data.step.lesson);

    // Quiz submit
    const quizRes = await agent.post(`/api/v1/paths/${pathId}/steps/0/quiz`).send({
      answers: [0, 1, 0],
    });
    expect(quizRes.status).toBe(200);
    expect(quizRes.body.data.score).toBe(3);

    // Weak answer fails (< 6/10)
    const weak = await agent.post(`/api/v1/paths/${pathId}/steps/0/explain`).send({
      userAnswer: 'I do not know yet.',
      inputMode: 'typed',
    });
    expect(weak.status).toBe(200);
    expect(weak.body.data.passed).toBe(false);
    expect(weak.body.data.missing.length).toBeGreaterThan(0);

    // Strong answer passes (>= 6/10) and completes step
    const strong = await agent.post(`/api/v1/paths/${pathId}/steps/0/explain`).send({
      userAnswer:
        'First understand the problem the concept solves. Then explain it in your own words using active recall and include a simple example.',
      inputMode: 'typed',
    });
    expect(strong.status).toBe(200);
    expect(strong.body.data.score).toBeGreaterThanOrEqual(6);
    expect(strong.body.data.passed).toBe(true);
    expect(strong.body.data.completed).toBe(true);

    // List and delete
    const list = await agent.get('/api/v1/paths');
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].completedCount).toBe(1);

    const del = await agent.delete(`/api/v1/paths/${pathId}`);
    expect(del.status).toBe(204);
  });

  it('uses listen-and-tap completion for alphabet goals', async () => {
    const { agent } = await registerAgent('alpha@example.com');
    const created = await agent.post('/api/v1/paths').send({
      topic: 'English alphabet phonics',
      level: 'new',
      language: 'en-IN',
    });
    expect(created.status).toBe(201);
    const pathId = created.body.data.id;
    expect(created.body.data.mode).toBe('listen_tap');

    const opened = await agent.post(`/api/v1/paths/${pathId}/steps/0/open`);
    expect(opened.status).toBe(200);
    expect(opened.body.data.step.mcqs[0].spokenText).toBe('A');

    const quizRes = await agent.post(`/api/v1/paths/${pathId}/steps/0/quiz`).send({
      answers: [0, 1, 2],
    });
    expect(quizRes.status).toBe(200);
    expect(quizRes.body.data.passed).toBe(true);
    expect(quizRes.body.data.completed).toBe(true);
  });
});
