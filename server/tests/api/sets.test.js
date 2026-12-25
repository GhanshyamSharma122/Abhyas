import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app.js';
import { Quiz } from '../../src/models/Quiz.js';
import { QnASet } from '../../src/models/QnASet.js';
import { QuizAttempt } from '../../src/models/QuizAttempt.js';
import { QnAAttempt } from '../../src/models/QnAAttempt.js';
import { Mistake } from '../../src/models/Mistake.js';
import {
  API,
  startDb,
  stopDb,
  clearDb,
  registerAgent,
  expectErrorShape,
  quizBody,
  mcq,
  qnaBody,
  qa,
} from '../helpers.js';

beforeAll(async () => {
  await startDb();
});

afterAll(async () => {
  await stopDb();
});

describe('sets, attempts, mistakes and cascade (plan §22.2 items 3, 4, 6, 7, 8)', () => {
  it('quiz CRUD, list filters, attempts and mistakes lifecycle', async () => {
    await clearDb();
    const { agent } = await registerAgent('quiz@example.com');
    const { agent: agentB } = await registerAgent('quiz-b@example.com');

    const create = await agent
      .post(`${API}/quizzes`)
      .send(
        quizBody(
          [
            mcq(),
            mcq({
              question: 'Which organelle makes ATP?',
              options: ['Nucleus', 'Ribosome', 'Mitochondrion', 'Golgi body'],
              correctIndex: 2,
              explanation: 'Mitochondria make ATP.',
            }),
          ],
          { title: 'Plant Quiz', subject: 'Biology' },
        ),
      );
    expect(create.status).toBe(201);
    expect(create.body.success).toBe(true);
    const quiz = create.body.data;
    expect(quiz).toMatchObject({ title: 'Plant Quiz', subject: 'Biology', level: 'college', language: 'en-IN', sourceType: 'manual', hasSource: false });
    expect(quiz).not.toHaveProperty('sourceText');
    expect(quiz).not.toHaveProperty('ownerId');
    expect(quiz.questions).toHaveLength(2);
    expect(quiz.questions[0].id).toMatch(/^[0-9a-f]{24}$/);
    expect(quiz.questions[0].options).toHaveLength(4);
    expect(quiz.questions[0].correctIndex).toBeGreaterThanOrEqual(0);
    expect(quiz.questions[0].correctIndex).toBeLessThanOrEqual(3);

    // list + query validation
    const list = await agent.get(`${API}/quizzes?page=1&limit=10&subject=biology&search=plant`);
    expect(list.status).toBe(200);
    expect(list.body.meta).toEqual({ page: 1, limit: 10, total: 1 });
    expect(list.body.data[0]).toMatchObject({ id: quiz.id, title: 'Plant Quiz', questionCount: 2 });
    expect(list.body.data[0]).not.toHaveProperty('questions');
    expect((await agent.get(`${API}/quizzes?subject=physics`)).body.meta.total).toBe(0);
    expectErrorShape(await agent.get(`${API}/quizzes?limit=999`), 422, 'VALIDATION_ERROR');
    expectErrorShape(await agent.get(`${API}/quizzes?page=0`), 422, 'VALIDATION_ERROR');
    expectErrorShape(await agent.get(`${API}/quizzes?ownerId=abc`), 422, 'VALIDATION_ERROR');

    // get + patch
    const got = await agent.get(`${API}/quizzes/${quiz.id}`);
    expect(got.status).toBe(200);
    expect(got.body.data.questions).toHaveLength(2);

    const patched = await agent.patch(`${API}/quizzes/${quiz.id}`).send({ title: 'Plant Quiz v2', subject: 'Botany' });
    expect(patched.status).toBe(200);
    expect(patched.body.data).toMatchObject({ title: 'Plant Quiz v2', subject: 'Botany' });
    expectErrorShape(await agent.patch(`${API}/quizzes/${quiz.id}`).send({}), 422, 'VALIDATION_ERROR');
    expectErrorShape(
      await agent.patch(`${API}/quizzes/${quiz.id}`).send({
        questions: [{ ...mcq(), id: '000000000000000000000000' }],
      }),
      422,
      'VALIDATION_ERROR',
    );

    // add a manual question
    const added = await agent
      .post(`${API}/quizzes/${quiz.id}/questions`)
      .send({ questions: [mcq({ question: 'What is the powerhouse of the cell?', options: ['A', 'B', 'C', 'D'], correctIndex: 0 })] });
    expect(added.status).toBe(201);
    expect(added.body.data.questions).toHaveLength(3);

    // add generated questions on a manual set without source -> 422
    expectErrorShape(await agent.post(`${API}/quizzes/${quiz.id}/questions`).send({ count: 5 }), 422, 'VALIDATION_ERROR');
    expectErrorShape(await agent.post(`${API}/quizzes/${quiz.id}/questions`).send({ count: 500 }), 422, 'VALIDATION_ERROR');

    // ownership: B gets 404 on every route for A's set
    for (const [method, path, body] of [
      ['get', `/quizzes/${quiz.id}`],
      ['patch', `/quizzes/${quiz.id}`, { title: 'Hacked' }],
      ['delete', `/quizzes/${quiz.id}`],
      ['post', `/quizzes/${quiz.id}/questions`, { questions: [mcq()] }],
      ['get', `/quizzes/${quiz.id}/attempts`],
      ['post', `/quizzes/${quiz.id}/attempts`, { answers: [{ questionId: quiz.questions[0].id, selectedIndex: 0 }] }],
    ]) {
      const res = await agentB[method](`${API}${path}`).send(body);
      expectErrorShape(res, 404, 'NOT_FOUND');
    }
    expect((await agentB.get(`${API}/quizzes`)).body.meta.total).toBe(0);
    expectErrorShape(await agent.get(`${API}/quizzes/not-an-object-id`), 404, 'NOT_FOUND');
    expectErrorShape(await agent.patch(`${API}/quizzes/not-an-object-id`).send({ title: 'X' }), 404, 'NOT_FOUND');
    expectErrorShape(await agent.delete(`${API}/quizzes/not-an-object-id`), 404, 'NOT_FOUND');

    // attempts on the first question
    const target = added.body.data.questions[0];
    const wrong = (target.correctIndex + 1) % 4;

    const attempt1 = await agent
      .post(`${API}/quizzes/${quiz.id}/attempts`)
      .send({ answers: [{ questionId: target.id, selectedIndex: wrong }] });
    expect(attempt1.status).toBe(201);
    expect(attempt1.body.data).toMatchObject({ score: 0, total: 3 });
    expect(attempt1.body.data.answers).toEqual([
      { questionId: target.id, selectedIndex: wrong, correctIndex: target.correctIndex, isCorrect: false },
    ]);

    const mistakes1 = await agent.get(`${API}/mistakes`);
    expect(mistakes1.status).toBe(200);
    expect(mistakes1.body.data).toHaveLength(1);
    const mistake = mistakes1.body.data[0];
    expect(mistake).toMatchObject({
      quizId: quiz.id,
      question: target.question,
      selectedIndex: wrong,
      correctIndex: target.correctIndex,
      wrongCount: 1,
      mastered: false,
    });
    expect(mistake.options).toEqual(target.options);

    // B cannot touch A's mistake
    expectErrorShape(await agentB.patch(`${API}/mistakes/${mistake.id}`).send({ mastered: true }), 404, 'NOT_FOUND');
    expectErrorShape(await agentB.delete(`${API}/mistakes/${mistake.id}`), 404, 'NOT_FOUND');
    expect((await agentB.get(`${API}/mistakes`)).body.data).toEqual([]);

    // wrong again -> wrongCount 2
    await agent.post(`${API}/quizzes/${quiz.id}/attempts`).send({ answers: [{ questionId: target.id, selectedIndex: null }] });
    expect((await agent.get(`${API}/mistakes`)).body.data[0].wrongCount).toBe(1); // null = skipped, not wrong

    await agent.post(`${API}/quizzes/${quiz.id}/attempts`).send({ answers: [{ questionId: target.id, selectedIndex: wrong }] });
    let mistakes = (await agent.get(`${API}/mistakes`)).body.data;
    expect(mistakes).toHaveLength(1);
    expect(mistakes[0].wrongCount).toBe(2);

    // PATCH mastered, then PATCH wrongAnswer refreshes the mistake
    const mastered = await agent.patch(`${API}/mistakes/${mistake.id}`).send({ mastered: true });
    expect(mastered.status).toBe(200);
    expect(mastered.body.data.mastered).toBe(true);
    expect((await agent.get(`${API}/mistakes`)).body.data).toHaveLength(0);

    const refreshed = await agent.patch(`${API}/mistakes/${mistake.id}`).send({ wrongAnswer: (wrong + 1) % 4 });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data).toMatchObject({ mastered: false, wrongCount: 3, selectedIndex: (wrong + 1) % 4 });
    expect((await agent.get(`${API}/mistakes`)).body.data).toHaveLength(1);
    expectErrorShape(await agent.patch(`${API}/mistakes/${mistake.id}`).send({ wrongAnswer: 9 }), 422, 'VALIDATION_ERROR');
    expectErrorShape(await agent.patch(`${API}/mistakes/${mistake.id}`).send({ mastered: true, extra: 1 }), 422, 'VALIDATION_ERROR');

    // correct answer -> mastered, hidden from GET /mistakes
    const correct = await agent
      .post(`${API}/quizzes/${quiz.id}/attempts`)
      .send({ answers: [{ questionId: target.id, selectedIndex: target.correctIndex }] });
    expect(correct.status).toBe(201);
    expect(correct.body.data).toMatchObject({ score: 1, total: 3 });
    expect(correct.body.data.answers[0].isCorrect).toBe(true);
    expect((await agent.get(`${API}/mistakes`)).body.data).toHaveLength(0);
    expect(await Mistake.countDocuments({ mastered: true })).toBe(1);

    // attempts list newest first, ownership checked
    const attempts = await agent.get(`${API}/quizzes/${quiz.id}/attempts`);
    expect(attempts.status).toBe(200);
    expect(attempts.body.data).toHaveLength(4);
    expect(attempts.body.data.map((a) => a.score)).toEqual([1, 0, 0, 0]);
    expectErrorShape(await agentB.get(`${API}/quizzes/${quiz.id}/attempts`), 404, 'NOT_FOUND');

    // bad attempt bodies
    expectErrorShape(
      await agent.post(`${API}/quizzes/${quiz.id}/attempts`).send({ answers: [{ questionId: '000000000000000000000000', selectedIndex: 0 }] }),
      422,
      'VALIDATION_ERROR',
    );
    expectErrorShape(
      await agent
        .post(`${API}/quizzes/${quiz.id}/attempts`)
        .send({
          answers: [
            { questionId: target.id, selectedIndex: 0 },
            { questionId: target.id, selectedIndex: 1 },
          ],
        }),
      422,
      'VALIDATION_ERROR',
    );
    expectErrorShape(await agent.post(`${API}/quizzes/${quiz.id}/attempts`).send({ answers: [] }), 422, 'VALIDATION_ERROR');
    expectErrorShape(
      await agent.post(`${API}/quizzes/${quiz.id}/attempts`).send({ answers: [{ questionId: target.id, selectedIndex: 4 }] }),
      422,
      'VALIDATION_ERROR',
    );

    // delete mistake
    const delMistake = await agent.delete(`${API}/mistakes/${mistake.id}`);
    expect(delMistake.status).toBe(204);
    expectErrorShape(await agent.delete(`${API}/mistakes/${mistake.id}`), 404, 'NOT_FOUND');

    // ownership: A's quiz still exists for A
    expect((await agent.get(`${API}/quizzes/${quiz.id}`)).status).toBe(200);
  });

  it('Q&A set: empty answer scores 0 and saves nothing, graded answer saved, follow-ups', async () => {
    await clearDb();
    const { agent } = await registerAgent('qna@example.com');
    const { agent: agentB } = await registerAgent('qna-b@example.com');

    const create = await agent.post(`${API}/qna-sets`).send(qnaBody([qa()]));
    expect(create.status).toBe(201);
    const set = create.body.data;
    expect(set).toMatchObject({ title: 'Plant Q&A', subject: 'Biology', language: 'en-IN', sourceType: 'manual', hasSource: false });
    expect(set).not.toHaveProperty('sourceText');
    expect(set.questions).toHaveLength(1);
    expect(set.questions[0].keyPoints).toHaveLength(1);
    expect(set.questions[0].keyPoints[0]).toMatchObject({ text: 'mock point', weight: 1 });
    const questionId = set.questions[0].id;

    // empty answer -> 200 with score 0, no attempt saved
    const empty = await agent.post(`${API}/qna-sets/${set.id}/attempts`).send({ questionId, userAnswer: '   ', inputMode: 'typed' });
    expect(empty.status).toBe(200);
    expect(empty.body.data).toEqual({ attemptId: null, score: 0, covered: [], missing: [], feedback: 'No answer provided.' });
    expect((await agent.get(`${API}/qna-sets/${set.id}/attempts`)).body.data).toEqual([]);
    expect(await QnAAttempt.countDocuments()).toBe(0);

    // wrong-ish answer (does not convey the point)
    const poor = await agent.post(`${API}/qna-sets/${set.id}/attempts`).send({ questionId, userAnswer: 'I do not remember', inputMode: 'voice' });
    expect(poor.status).toBe(201);
    expect(poor.body.data.attemptId).toMatch(/^[0-9a-f]{24}$/);
    expect(poor.body.data).toMatchObject({ score: 0, covered: [], missing: ['mock point'], feedback: 'Good attempt. Review the missed points.' });

    // strong answer -> full score
    const strong = await agent
      .post(`${API}/qna-sets/${set.id}/attempts`)
      .send({ questionId, userAnswer: 'This mock point is explained here.', inputMode: 'typed' });
    expect(strong.status).toBe(201);
    expect(strong.body.data).toMatchObject({ score: 10, covered: ['mock point'], missing: [] });

    const attempts = await agent.get(`${API}/qna-sets/${set.id}/attempts`);
    expect(attempts.status).toBe(200);
    expect(attempts.body.data).toHaveLength(2);
    expect(attempts.body.data[0]).toMatchObject({ question: 'What is photosynthesis?', userAnswer: 'This mock point is explained here.', inputMode: 'typed', gradingMode: 'balanced', score: 10 });
    expect(attempts.body.data[0].probabilities.points).toEqual([0.9]);

    // unknown question id -> 404, invalid body -> 422
    expectErrorShape(
      await agent.post(`${API}/qna-sets/${set.id}/attempts`).send({ questionId: '000000000000000000000000', userAnswer: 'x', inputMode: 'typed' }),
      404,
      'NOT_FOUND',
    );
    expectErrorShape(
      await agent.post(`${API}/qna-sets/${set.id}/attempts`).send({ questionId, userAnswer: 'x', inputMode: 'telepathy' }),
      422,
      'VALIDATION_ERROR',
    );
    expectErrorShape(
      await agent.post(`${API}/qna-sets/${set.id}/attempts`).send({ questionId, userAnswer: 'x'.repeat(5001), inputMode: 'typed' }),
      422,
      'VALIDATION_ERROR',
    );

    // follow-up (viva) + follow-up grade
    const follow = await agent.post(`${API}/qna-sets/${set.id}/follow-up`).send({ questionId, missedPoint: 'mock point' });
    expect(follow.status).toBe(200);
    expect(follow.body.data).toEqual({ question: 'Can you explain that point further?' });

    const followGood = await agent
      .post(`${API}/qna-sets/${set.id}/follow-up/grade`)
      .send({ followUp: 'Can you explain that point further?', missedPoint: 'mock point', userAnswer: 'The mock point means plants need it.' });
    expect(followGood.status).toBe(200);
    expect(followGood.body.data).toEqual({ covered: true, feedback: 'Good attempt. Review the missed points.' });

    const followBad = await agent
      .post(`${API}/qna-sets/${set.id}/follow-up/grade`)
      .send({ followUp: 'Can you explain that point further?', missedPoint: 'mock point', userAnswer: '' });
    expect(followBad.status).toBe(200);
    expect(followBad.body.data.covered).toBe(false);

    // add manual question, patch title
    const added = await agent
      .post(`${API}/qna-sets/${set.id}/questions`)
      .send({ questions: [qa({ question: 'Why are leaves green?', answer: 'Chlorophyll absorbs red and blue light.' })] });
    expect(added.status).toBe(201);
    expect(added.body.data.questions).toHaveLength(2);
    const patched = await agent.patch(`${API}/qna-sets/${set.id}`).send({ title: 'Photosynthesis Q&A' });
    expect(patched.status).toBe(200);
    expect(patched.body.data.title).toBe('Photosynthesis Q&A');
    expectErrorShape(await agent.post(`${API}/qna-sets/${set.id}/questions`).send({ count: 3 }), 422, 'VALIDATION_ERROR');

    // list + filters
    const list = await agent.get(`${API}/qna-sets?search=photosynthesis`);
    expect(list.status).toBe(200);
    expect(list.body.meta).toEqual({ page: 1, limit: 20, total: 1 });
    expect(list.body.data[0]).toMatchObject({ id: set.id, questionCount: 2 });

    // ownership -> 404 everywhere for B
    for (const [method, path, body] of [
      ['get', `/qna-sets/${set.id}`],
      ['patch', `/qna-sets/${set.id}`, { title: 'Hacked' }],
      ['delete', `/qna-sets/${set.id}`],
      ['post', `/qna-sets/${set.id}/questions`, { questions: [qa()] }],
      ['get', `/qna-sets/${set.id}/attempts`],
      ['post', `/qna-sets/${set.id}/attempts`, { questionId, userAnswer: 'mock point', inputMode: 'typed' }],
      ['post', `/qna-sets/${set.id}/follow-up`, { questionId, missedPoint: 'mock point' }],
      ['post', `/qna-sets/${set.id}/follow-up/grade`, { followUp: 'Q?', missedPoint: 'mock point', userAnswer: 'mock point' }],
    ]) {
      const res = await agentB[method](`${API}${path}`).send(body);
      expectErrorShape(res, 404, 'NOT_FOUND');
    }
    expect((await agentB.get(`${API}/qna-sets`)).body.meta.total).toBe(0);
    expectErrorShape(await agent.get(`${API}/qna-sets/bad-id`), 404, 'NOT_FOUND');
  });

  it('deleting a set removes its attempts and mistakes (item 8)', async () => {
    await clearDb();
    const { agent } = await registerAgent('cascade@example.com');

    const quizRes = await agent.post(`${API}/quizzes`).send(quizBody([mcq()]));
    const quiz = quizRes.body.data;
    const q = quiz.questions[0];
    await agent
      .post(`${API}/quizzes/${quiz.id}/attempts`)
      .send({ answers: [{ questionId: q.id, selectedIndex: (q.correctIndex + 1) % 4 }] });
    expect(await QuizAttempt.countDocuments({ quizId: quiz.id })).toBe(1);
    expect(await Mistake.countDocuments({ quizId: quiz.id })).toBe(1);
    expect((await agent.get(`${API}/mistakes`)).body.data).toHaveLength(1);

    const del = await agent.delete(`${API}/quizzes/${quiz.id}`);
    expect(del.status).toBe(204);
    expect(del.text).toBe('');
    expectErrorShape(await agent.get(`${API}/quizzes/${quiz.id}`), 404, 'NOT_FOUND');
    expectErrorShape(await agent.get(`${API}/quizzes/${quiz.id}/attempts`), 404, 'NOT_FOUND');
    expectErrorShape(await agent.delete(`${API}/quizzes/${quiz.id}`), 404, 'NOT_FOUND');
    expect(await Quiz.countDocuments()).toBe(0);
    expect(await QuizAttempt.countDocuments()).toBe(0);
    expect(await Mistake.countDocuments()).toBe(0);
    expect((await agent.get(`${API}/mistakes`)).body.data).toEqual([]);

    // Q&A cascade
    const setRes = await agent.post(`${API}/qna-sets`).send(qnaBody([qa()]));
    const set = setRes.body.data;
    await agent.post(`${API}/qna-sets/${set.id}/attempts`).send({ questionId: set.questions[0].id, userAnswer: 'mock point', inputMode: 'typed' });
    expect(await QnAAttempt.countDocuments({ setId: set.id })).toBe(1);
    expect((await agent.delete(`${API}/qna-sets/${set.id}`)).status).toBe(204);
    expect(await QnASet.countDocuments()).toBe(0);
    expect(await QnAAttempt.countDocuments()).toBe(0);
    expectErrorShape(await agent.get(`${API}/qna-sets/${set.id}`), 404, 'NOT_FOUND');
  });

  it('stats summarize sets, attempts, mistakes and recent activity', async () => {
    await clearDb();
    const { agent } = await registerAgent('stats@example.com');

    const emptyStats = await agent.get(`${API}/stats`);
    expect(emptyStats.status).toBe(200);
    expect(emptyStats.body.data).toEqual({
      quizCount: 0,
      qnaSetCount: 0,
      openMistakes: 0,
      streakDays: 0,
      avgQuizPercent: null,
      avgQnaScore: null,
      recent: [],
      weakSubjects: [],
    });

    const quizRes = await agent.post(`${API}/quizzes`).send(quizBody([mcq()]));
    const quiz = quizRes.body.data;
    const q = quiz.questions[0];
    await agent
      .post(`${API}/quizzes/${quiz.id}/attempts`)
      .send({ answers: [{ questionId: q.id, selectedIndex: (q.correctIndex + 1) % 4 }] });

    const setRes = await agent.post(`${API}/qna-sets`).send(qnaBody([qa()]));
    const set = setRes.body.data;
    await agent.post(`${API}/qna-sets/${set.id}/attempts`).send({ questionId: set.questions[0].id, userAnswer: '   ', inputMode: 'typed' });
    await agent.post(`${API}/qna-sets/${set.id}/attempts`).send({ questionId: set.questions[0].id, userAnswer: 'mock point', inputMode: 'voice' });

    const stats = await agent.get(`${API}/stats`);
    expect(stats.status).toBe(200);
    const data = stats.body.data;
    expect(data.quizCount).toBe(1);
    expect(data.qnaSetCount).toBe(1);
    expect(data.openMistakes).toBe(1);
    expect(data.streakDays).toBe(1);
    expect(data.avgQuizPercent).toBe(0);
    expect(data.avgQnaScore).toBe(10);
    expect(data.recent).toHaveLength(2);
    expect(data.recent[0]).toMatchObject({ type: 'qna', title: 'Plant Q&A', scoreLabel: '10 / 10' });
    expect(data.recent[1]).toMatchObject({ type: 'quiz', title: 'Plant Quiz', scoreLabel: '0/1' });
    expect(data.weakSubjects).toEqual([]);

    await agent.delete(`${API}/quizzes/${quiz.id}`);
    const after = (await agent.get(`${API}/stats`)).body.data;
    expect(after).toMatchObject({ quizCount: 0, qnaSetCount: 1, openMistakes: 0, avgQuizPercent: null, avgQnaScore: 10 });
    expect(after.recent).toHaveLength(1);
    expect(after.recent[0].type).toBe('qna');
  });
});
