import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Job } from '../../src/models/Job.js';
import { API, clearDb, expectErrorShape, registerAgent, startDb, stopDb } from '../helpers.js';

beforeAll(async () => {
  await startDb();
});

afterAll(async () => {
  await stopDb();
});

const pdf = Buffer.from('%PDF-1.4\n% test upload\n');

function pdfRequest(agent, path, title) {
  return agent
    .post(`${API}${path}`)
    .field('title', title)
    .field('subject', 'Biology')
    .field('level', 'college')
    .field('language', 'en-IN')
    .field('count', '2')
    .field('sourceType', 'pdf')
    .attach('file', pdf, { filename: 'source.pdf', contentType: 'application/pdf' });
}

describe('multipart PDF set creation', () => {
  it('queues quiz and Q&A PDF jobs with the uploaded file metadata', async () => {
    await clearDb();
    const { agent } = await registerAgent('pdf@example.com');

    const quiz = await pdfRequest(agent, '/quizzes', 'PDF quiz');
    expect(quiz.status).toBe(202);
    expect(quiz.body.data.jobId).toMatch(/^[0-9a-f]{24}$/);
    const quizJob = await Job.findById(quiz.body.data.jobId).lean();
    expect(quizJob).toMatchObject({ type: 'generate_quiz', status: 'queued' });
    expect(quizJob.payload).toMatchObject({ sourceType: 'pdf', title: 'PDF quiz', count: 2 });
    expect(quizJob.payload.tempFile).toMatch(/\.pdf$/);

    const qna = await pdfRequest(agent, '/qna-sets', 'PDF Q&A');
    expect(qna.status).toBe(202);
    const qnaJob = await Job.findById(qna.body.data.jobId).lean();
    expect(qnaJob).toMatchObject({ type: 'generate_qna', status: 'queued' });
    expect(qnaJob.payload).toMatchObject({ sourceType: 'pdf', title: 'PDF Q&A', count: 2 });
  });

  it('rejects a multipart request without a file', async () => {
    await clearDb();
    const { agent } = await registerAgent('pdf-missing@example.com');
    const response = await agent
      .post(`${API}/quizzes`)
      .field('title', 'Missing PDF')
      .field('subject', 'Biology')
      .field('level', 'college')
      .field('language', 'en-IN')
      .field('count', '2')
      .field('sourceType', 'pdf');
    expectErrorShape(response, 422, 'VALIDATION_ERROR');
  });
});
