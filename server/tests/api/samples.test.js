import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { API, startDb, stopDb, clearDb, registerAgent, expectErrorShape, quizBody, mcq, qnaBody, qa } from '../helpers.js';
import { Quiz } from '../../src/models/Quiz.js';
import { QnASet } from '../../src/models/QnASet.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SAMPLES = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../fixtures/sample-sets.json'), 'utf8'));
const EN_QUIZ = SAMPLES.find((s) => s.sampleKey === 'quiz-en-v1');

beforeAll(async () => {
  await startDb();
});

afterAll(async () => {
  await stopDb();
});

describe('sample sets (plan §22.2 items 13, 14, 15)', () => {
  it('load -> created 4, reload -> created 0, after deleting one -> created 1', async () => {
    await clearDb();
    const { agent } = await registerAgent('samples@example.com');

    const first = await agent.post(`${API}/samples`);
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ success: true, data: { created: 4 } });

    const again = await agent.post(`${API}/samples`);
    expect(again.status).toBe(200);
    expect(again.body.data).toEqual({ created: 0 });

    const quizzes = await agent.get(`${API}/quizzes`);
    expect(quizzes.status).toBe(200);
    expect(quizzes.body.meta.total).toBe(2);
    const qna = await agent.get(`${API}/qna-sets`);
    expect(qna.body.meta.total).toBe(2);
    expect(quizzes.body.data.map((s) => s.title).sort()).toEqual(SAMPLES.filter((s) => s.kind === 'quiz').map((s) => s.title).sort());
    expect(quizzes.body.data[0]).toMatchObject({ sourceType: 'manual' });

    // Stats reflect the loaded sets.
    const stats = (await agent.get(`${API}/stats`)).body.data;
    expect(stats).toMatchObject({ quizCount: 2, qnaSetCount: 2, openMistakes: 0, avgQuizPercent: null, avgQnaScore: null, recent: [] });

    // Fixture quiz content is stored exactly (options not shuffled) and answers are intact.
    const enQuiz = quizzes.body.data.find((s) => s.title === EN_QUIZ.title);
    const full = await agent.get(`${API}/quizzes/${enQuiz.id}`);
    expect(full.body.data.questions).toHaveLength(5);
    expect(full.body.data.questions.map((q) => ({ question: q.question, options: q.options, correctIndex: q.correctIndex }))).toEqual(
      EN_QUIZ.questions.map((q) => ({ question: q.question, options: q.options, correctIndex: q.correctIndex })),
    );
    expect(full.body.data.hasSource).toBe(false);

    // Delete one sample quiz, then reload: only that one comes back.
    const del = await agent.delete(`${API}/quizzes/${enQuiz.id}`);
    expect(del.status).toBe(204);
    expect((await agent.get(`${API}/quizzes`)).body.meta.total).toBe(1);

    const reload = await agent.post(`${API}/samples`);
    expect(reload.status).toBe(200);
    expect(reload.body.data).toEqual({ created: 1 });
    const after = await agent.get(`${API}/quizzes`);
    expect(after.body.meta.total).toBe(2);
    const restored = after.body.data.find((s) => s.title === EN_QUIZ.title);
    expect(restored).toBeTruthy();
    expect((await agent.get(`${API}/quizzes/${restored.id}`)).body.data.questions).toHaveLength(5);
    expect(await QnASet.countDocuments()).toBe(2);
  });

  it('two simultaneous POST /samples leave exactly four sample sets', async () => {
    await clearDb();
    const { agent } = await registerAgent('samples-race@example.com');

    const [a, b] = await Promise.all([agent.post(`${API}/samples`), agent.post(`${API}/samples`)]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(a.body.data.created + b.body.data.created).toBe(4);
    expect([a.body.data.created, b.body.data.created].sort()).toEqual([0, 4]);

    const quizzes = await agent.get(`${API}/quizzes`);
    const qna = await agent.get(`${API}/qna-sets`);
    expect(quizzes.body.meta.total).toBe(2);
    expect(qna.body.meta.total).toBe(2);
    expect(await Quiz.countDocuments()).toBe(2);
    expect(await QnASet.countDocuments()).toBe(2);

    // A third load is still a no-op.
    expect((await agent.post(`${API}/samples`)).body.data).toEqual({ created: 0 });
  });

  it('editing a sample set then loading again keeps the edit; sampleKey is never exposed and is rejected in bodies', async () => {
    await clearDb();
    const { agent } = await registerAgent('samples-edit@example.com');

    expect((await agent.post(`${API}/samples`)).body.data.created).toBe(4);
    const quizzes = await agent.get(`${API}/quizzes`);
    const qna = await agent.get(`${API}/qna-sets`);
    expect(JSON.stringify(quizzes.body)).not.toContain('sampleKey');
    expect(JSON.stringify(qna.body)).not.toContain('sampleKey');

    const target = quizzes.body.data.find((s) => s.title === EN_QUIZ.title);
    expect(target).toBeTruthy();

    const got = await agent.get(`${API}/quizzes/${target.id}`);
    expect(JSON.stringify(got.body)).not.toContain('sampleKey');

    const edited = await agent.patch(`${API}/quizzes/${target.id}`).send({ title: 'My Edited Sample Quiz' });
    expect(edited.status).toBe(200);
    expect(edited.body.data.title).toBe('My Edited Sample Quiz');
    expect(JSON.stringify(edited.body)).not.toContain('sampleKey');

    const qnaTarget = qna.body.data[0];
    const qnaGot = await agent.get(`${API}/qna-sets/${qnaTarget.id}`);
    expect(JSON.stringify(qnaGot.body)).not.toContain('sampleKey');

    // The sampleKey still exists in the database, hidden from the API.
    expect(await Quiz.countDocuments({ sampleKey: 'quiz-en-v1' })).toBe(1);

    // Loading again does not overwrite the edit or add duplicates.
    expect((await agent.post(`${API}/samples`)).body.data).toEqual({ created: 0 });
    const kept = await agent.get(`${API}/quizzes/${target.id}`);
    expect(kept.body.data.title).toBe('My Edited Sample Quiz');

    // sampleKey is rejected in request bodies (unknown key).
    expectErrorShape(await agent.patch(`${API}/quizzes/${target.id}`).send({ sampleKey: 'other-key' }), 422, 'VALIDATION_ERROR');
    expectErrorShape(await agent.patch(`${API}/qna-sets/${qnaTarget.id}`).send({ sampleKey: 'other-key' }), 422, 'VALIDATION_ERROR');
    expectErrorShape(await agent.post(`${API}/quizzes`).send({ ...quizBody([mcq()]), sampleKey: 'quiz-en-v2' }), 422, 'VALIDATION_ERROR');
    expectErrorShape(
      await agent
        .post(`${API}/qna-sets`)
        .send({ ...qnaBody([qa()]), source: { type: 'manual', questions: [{ ...qa(), sampleKey: 'qna-en-v2' }] } }),
      422,
      'VALIDATION_ERROR',
    );

    // Nothing changed from the rejected calls.
    expect((await agent.get(`${API}/quizzes`)).body.meta.total).toBe(2);
    expect((await agent.get(`${API}/quizzes/${target.id}`)).body.data.title).toBe('My Edited Sample Quiz');
    expect((await agent.get(`${API}/qna-sets`)).body.meta.total).toBe(2);
    expect((await agent.get(`${API}/quizzes/${target.id}`)).body.data.questions).toHaveLength(5);
  });
});
