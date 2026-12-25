import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { API, startDb, stopDb, clearDb, registerAgent, expectErrorShape, waitForJob } from '../helpers.js';
import { startWorker, stopWorker, startupJobs, claimJob, runJob } from '../../src/jobs/worker.js';
import { createGenerationJob } from '../../src/services/generation.service.js';
import { Job } from '../../src/models/Job.js';
import { Quiz } from '../../src/models/Quiz.js';
import { TMP_DIR } from '../../src/middlewares/upload.js';
import mongoose from 'mongoose';

beforeAll(async () => {
  await startDb();
});

afterEach(() => {
  stopWorker();
});

afterAll(async () => {
  stopWorker();
  await stopDb();
});

const TOPIC_QUIZ = {
  title: 'Mughal History',
  subject: 'History',
  level: 'college',
  language: 'hi-IN',
  count: 10,
  source: { type: 'topic', topic: 'Mughal history', difficulty: 'medium' },
};

describe('generation jobs, recovery and temp cleanup (plan §22.2 items 5, 11, 12)', () => {
  it('topic quiz -> 202, job reaches done, set has 10 questions (item 5)', async () => {
    await clearDb();
    const { agent } = await registerAgent('jobs@example.com');
    const { agent: agentB } = await registerAgent('jobs-b@example.com');

    startWorker();
    try {
      const create = await agent.post(`${API}/quizzes`).send(TOPIC_QUIZ);
      expect(create.status).toBe(202);
      const jobId = create.body.data.jobId;
      expect(jobId).toMatch(/^[0-9a-f]{24}$/);

      const done = await waitForJob(agent, jobId);
      expect(done.status).toBe(200);
      expect(done.body.data).toMatchObject({ id: jobId, status: 'done', progress: 100, error: null });
      expect(done.body.data.result.requested).toBe(10);
      expect(done.body.data.result.added).toBe(10);
      const setId = done.body.data.result.setId;
      expect(setId).toMatch(/^[0-9a-f]{24}$/);

      const set = await agent.get(`${API}/quizzes/${setId}`);
      expect(set.status).toBe(200);
      expect(set.body.data).toMatchObject({
        id: setId,
        title: 'Mughal History',
        subject: 'History',
        language: 'hi-IN',
        sourceType: 'topic',
        hasSource: true,
      });
      expect(set.body.data).not.toHaveProperty('sourceText');
      expect(set.body.data.questions).toHaveLength(10);
      for (const q of set.body.data.questions) {
        expect(typeof q.question).toBe('string');
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThanOrEqual(3);
        expect(q.id).toMatch(/^[0-9a-f]{24}$/);
      }

      const list = await agent.get(`${API}/quizzes`);
      expect(list.body.meta.total).toBe(1);
      expect(list.body.data[0]).toMatchObject({ id: setId, questionCount: 10, sourceType: 'topic' });

      // A generated topic set keeps its source (unlike manual sets) so it can add more questions later.
      const queuedAgain = await Job.findById(jobId);
      expect(queuedAgain.result.added).toBe(10);
      expect(set.body.data.questions.map((q) => q.question).length).toBeGreaterThan(0);

      // Ownership and malformed ids on the job endpoint.
      expectErrorShape(await agentB.get(`${API}/generation-jobs/${jobId}`), 404, 'NOT_FOUND');
      expectErrorShape(await agentB.get(`${API}/quizzes/${setId}`), 404, 'NOT_FOUND');
      expectErrorShape(await agent.get(`${API}/generation-jobs/bad-id`), 404, 'NOT_FOUND');
      expectErrorShape(await agent.get(`${API}/generation-jobs/000000000000000000000000`), 404, 'NOT_FOUND');
    } finally {
      stopWorker();
    }
  });

  it('topic Q&A and text quiz jobs finish with the planned counts; invalid requests are rejected', async () => {
    await clearDb();
    const { agent } = await registerAgent('jobs2@example.com');
    const me = await agent.get(`${API}/auth/me`);
    expect(me.status).toBe(200);

    // Validation errors never create jobs.
    expectErrorShape(await agent.post(`${API}/quizzes`).send({ ...TOPIC_QUIZ, count: 101 }), 422, 'VALIDATION_ERROR');
    expectErrorShape(await agent.post(`${API}/quizzes`).send({ ...TOPIC_QUIZ, count: undefined }), 422, 'VALIDATION_ERROR');
    expectErrorShape(await agent.post(`${API}/quizzes`).send({ ...TOPIC_QUIZ, source: { type: 'topic', topic: 'ab' } }), 422, 'VALIDATION_ERROR');
    expectErrorShape(
      await agent.post(`${API}/qna-sets`).send({
        title: 'Short text',
        subject: 'Biology',
        language: 'en-IN',
        count: 3,
        source: { type: 'text', text: 'too short' },
      }),
      422,
      'VALIDATION_ERROR',
    );
    expectErrorShape(
      await agent.post(`${API}/quizzes`).send({ ...TOPIC_QUIZ, source: { type: 'pdf' }, extra: 'x' }),
      422,
      'VALIDATION_ERROR',
    );
    expectErrorShape(
      await agent.post(`${API}/quizzes`).send({ ...TOPIC_QUIZ, source: { type: 'pdf' } }),
      422,
      'VALIDATION_ERROR',
    );
    const noFile = await agent
      .post(`${API}/quizzes`)
      .field('title', 'PDF Quiz')
      .field('subject', 'History')
      .field('language', 'en-IN')
      .field('count', '5')
      .field('sourceType', 'pdf');
    expectErrorShape(noFile, 422, 'VALIDATION_ERROR');
    expect(await Job.countDocuments()).toBe(0);

    startWorker();
    try {
      const qnaCreate = await agent.post(`${API}/qna-sets`).send({
        title: 'Mughal Q&A',
        subject: 'History',
        language: 'en-IN',
        count: 3,
        source: { type: 'topic', topic: 'Mughal history' },
      });
      expect(qnaCreate.status).toBe(202);
      const qnaDone = await waitForJob(agent, qnaCreate.body.data.jobId);
      expect(qnaDone.body.data.status).toBe('done');
      expect(qnaDone.body.data.result).toMatchObject({ added: 3, requested: 3 });
      const qnaSet = await agent.get(`${API}/qna-sets/${qnaDone.body.data.result.setId}`);
      expect(qnaSet.status).toBe(200);
      expect(qnaSet.body.data.questions).toHaveLength(3);
      expect(qnaSet.body.data.hasSource).toBe(true);
      expect(qnaSet.body.data.questions[0]).toHaveProperty('answer');
      expect(qnaSet.body.data.questions[0]).toHaveProperty('keywords');
      expect(qnaSet.body.data.questions[0]).toHaveProperty('keyPoints');

      // Append more questions to the same set: the mock fixture overlaps, so only new items are added.
      const qnaId = qnaSet.body.data.id;
      const append = await agent.post(`${API}/qna-sets/${qnaId}/questions`).send({ count: 5 });
      expect(append.status).toBe(202);
      const appendDone = await waitForJob(agent, append.body.data.jobId);
      expect(appendDone.body.data.status).toBe('done');
      expect(appendDone.body.data.result).toMatchObject({ setId: qnaId, added: 2, requested: 5 });
      const grown = await agent.get(`${API}/qna-sets/${qnaId}`);
      expect(grown.body.data.questions).toHaveLength(5);
      expect(new Set(grown.body.data.questions.map((q) => q.question)).size).toBe(5);

      const text = Array.from(
        { length: 8 },
        (_, i) => `Sentence ${i + 1} explains how plants make food from sunlight with chlorophyll and water.`,
      ).join(' ');
      expect(text.length).toBeGreaterThanOrEqual(100);
      const quizCreate = await agent.post(`${API}/quizzes`).send({
        title: 'Photosynthesis Quiz',
        subject: 'Biology',
        language: 'en-IN',
        count: 5,
        source: { type: 'text', text },
      });
      expect(quizCreate.status).toBe(202);
      const quizDone = await waitForJob(agent, quizCreate.body.data.jobId);
      expect(quizDone.body.data.status).toBe('done');
      expect(quizDone.body.data.result).toMatchObject({ added: 5, requested: 5 });
      const quiz = await agent.get(`${API}/quizzes/${quizDone.body.data.result.setId}`);
      expect(quiz.body.data.questions).toHaveLength(5);
      expect(quiz.body.data.sourceType).toBe('text');
      expect(quiz.body.data.hasSource).toBe(true);

      // With the fixed mock fixture every candidate is a duplicate, so the append job fails safely.
      const quizId = quiz.body.data.id;
      const appendQuiz = await agent.post(`${API}/quizzes/${quizId}/questions`).send({ count: 2 });
      expect(appendQuiz.status).toBe(202);
      const appendQuizDone = await waitForJob(agent, appendQuiz.body.data.jobId);
      expect(appendQuizDone.body.data.status).toBe('failed');
      expect(appendQuizDone.body.data.error).toEqual({
        code: 'AI_UNAVAILABLE',
        message: 'Could not generate questions. Please try again.',
      });
      expect((await agent.get(`${API}/quizzes/${quizId}`)).body.data.questions).toHaveLength(5);
    } finally {
      stopWorker();
    }
  });

  it('a failing handler stores a safe error (append job on a deleted set -> NOT_FOUND)', async () => {
    await clearDb();
    const { agent } = await registerAgent('jobs-fail@example.com');
    const me = await agent.get(`${API}/auth/me`);
    const userId = me.body.data.user.id;

    const job = await createGenerationJob({
      userId,
      kind: 'qna',
      append: true,
      setId: new mongoose.Types.ObjectId(),
      fields: {
        title: 'Deleted set',
        subject: 'Biology',
        language: 'en-IN',
        sourceType: 'text',
        sourceText: 'Photosynthesis is the process plants use to convert light energy into chemical energy. '.repeat(3),
      },
      count: 3,
    });

    const claimed = await claimJob(['generate_qna']);
    expect(String(claimed._id)).toBe(String(job._id));
    await runJob(claimed);

    const stored = await Job.findById(job._id);
    expect(stored.status).toBe('failed');
    expect(stored.error.code).toBe('NOT_FOUND');
    expect(stored.error.message).toBe('This set no longer exists.');

    const res = await agent.get(`${API}/generation-jobs/${job._id}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: String(job._id),
      status: 'failed',
      result: null,
      error: { code: 'NOT_FOUND', message: 'This set no longer exists.' },
    });
    expect(JSON.stringify(res.body)).not.toMatch(/stack|node_modules/);
  });

  it('recovery: running job with attempts 1 is requeued, attempts 3 is failed (item 11)', async () => {
    await clearDb();
    const { agent } = await registerAgent('recover@example.com');
    const userId = (await agent.get(`${API}/auth/me`)).body.data.user.id;
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    const one = await Job.create({ userId, type: 'generate_quiz', status: 'running', attempts: 1, payload: {}, expiresAt });
    const two = await Job.create({ userId, type: 'generate_quiz', status: 'running', attempts: 2, payload: {}, expiresAt });
    const three = await Job.create({ userId, type: 'generate_quiz', status: 'running', attempts: 3, payload: {}, expiresAt });
    const alreadyQueued = await Job.create({ userId, type: 'generate_quiz', status: 'queued', attempts: 0, payload: {}, expiresAt });
    const alreadyFailed = await Job.create({
      userId,
      type: 'generate_quiz',
      status: 'failed',
      attempts: 3,
      error: { code: 'AI_UNAVAILABLE', message: 'old failure' },
      payload: {},
      expiresAt,
    });

    await startupJobs();

    expect((await Job.findById(one._id)).status).toBe('queued');
    expect((await Job.findById(one._id)).attempts).toBe(1);
    expect((await Job.findById(two._id)).status).toBe('queued');
    expect((await Job.findById(two._id)).attempts).toBe(2);

    const failed = await Job.findById(three._id);
    expect(failed.status).toBe('failed');
    expect(failed.error.code).toBe('INTERNAL');
    expect(failed.error.message).toBe('Something went wrong');
    expect((await Job.findById(alreadyQueued._id)).status).toBe('queued');
    expect((await Job.findById(alreadyFailed._id)).error.message).toBe('old failure');
  });

  it('re-running a job whose set was already saved adds no set and no questions', async () => {
    await clearDb();
    const { agent } = await registerAgent('rerun@example.com');

    startWorker();
    let jobId;
    let setId;
    try {
      const create = await agent.post(`${API}/quizzes`).send(TOPIC_QUIZ);
      jobId = create.body.data.jobId;
      const done = await waitForJob(agent, jobId);
      expect(done.body.data.status).toBe('done');
      setId = done.body.data.result.setId;
    } finally {
      stopWorker();
    }

    const before = await Quiz.findById(setId);
    expect(before.questions).toHaveLength(10);
    expect(String(before.lastJob.id)).toBe(jobId);

    // Simulate a crash after saving the set but before the job was marked done.
    await Job.updateOne({ _id: jobId }, { $set: { status: 'queued', attempts: 1, progress: 20 } });
    const claimed = await claimJob(['generate_quiz']);
    expect(String(claimed._id)).toBe(jobId);
    await runJob(claimed);

    const job = await Job.findById(jobId);
    expect(job.status).toBe('done');
    expect(job.progress).toBe(100);
    expect(job.result).toEqual({ setId, added: 10, requested: 10 });
    expect(await Quiz.countDocuments({ ownerId: before.ownerId })).toBe(1);
    const after = await Quiz.findById(setId);
    expect(after.questions).toHaveLength(10);
    expect(String(after.lastJob.id)).toBe(jobId);
  });

  it('startup cleanup deletes unreferenced temp files and keeps files named by queued jobs (item 12)', async () => {
    await clearDb();
    const { agent } = await registerAgent('cleanup@example.com');
    const userId = (await agent.get(`${API}/auth/me`)).body.data.user.id;
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    fs.mkdirSync(TMP_DIR, { recursive: true });
    const orphan = `orphan-${Date.now()}.txt`;
    const orphanRef = `orphan-ref-${Date.now()}.pdf`;
    const keep = `keep-${Date.now()}.pdf`;
    fs.writeFileSync(path.join(TMP_DIR, orphan), 'orphan');
    fs.writeFileSync(path.join(TMP_DIR, orphanRef), 'orphan but referenced by a job that is now failed');
    fs.writeFileSync(path.join(TMP_DIR, keep), 'referenced by a requeued job');

    // A running job with attempts 1 is requeued by recovery, so its file must survive cleanup.
    const keepJob = await Job.create({
      userId,
      type: 'generate_quiz',
      status: 'running',
      attempts: 1,
      payload: { tempFile: keep },
      expiresAt,
    });
    // A running job that hit the attempt limit becomes failed, so its file is unreferenced and removed.
    const deadJob = await Job.create({
      userId,
      type: 'generate_quiz',
      status: 'running',
      attempts: 3,
      payload: { tempFile: orphanRef },
      expiresAt,
    });

    try {
      await startupJobs();
      expect(fs.existsSync(path.join(TMP_DIR, orphan))).toBe(false);
      expect(fs.existsSync(path.join(TMP_DIR, orphanRef))).toBe(false);
      expect(fs.existsSync(path.join(TMP_DIR, keep))).toBe(true);
      expect((await Job.findById(keepJob._id)).status).toBe('queued');
      expect((await Job.findById(deadJob._id)).status).toBe('failed');
    } finally {
      fs.rmSync(path.join(TMP_DIR, orphan), { force: true });
      fs.rmSync(path.join(TMP_DIR, orphanRef), { force: true });
      fs.rmSync(path.join(TMP_DIR, keep), { force: true });
    }
  });
});
