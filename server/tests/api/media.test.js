import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app.js';
import { API, startDb, stopDb, clearDb, registerAgent, expectErrorShape } from '../helpers.js';
import { claimJob, runJob } from '../../src/jobs/worker.js';
import { TMP_DIR } from '../../src/middlewares/upload.js';
import { Job } from '../../src/models/Job.js';
import { UsageLog } from '../../src/models/UsageLog.js';
import { speechCachePath, speakerFor } from '../../src/services/tts.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WAV = fs.readFileSync(path.resolve(__dirname, '../../fixtures/silence.wav'));
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

function binaryParser(res, callback) {
  const data = [];
  res.on('data', (chunk) => data.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(data)));
}

beforeAll(async () => {
  await startDb();
});

afterAll(async () => {
  await stopDb();
});

describe('media routes and upload checks (plan §22.2 items 9, 10)', () => {
  it('transcriptions: valid WAV -> 200, wrong type -> 415, oversize -> 413', async () => {
    await clearDb();
    const { agent } = await registerAgent('media@example.com');

    const ok = await agent
      .post(`${API}/transcriptions`)
      .field('language', 'en-IN')
      .attach('audio', WAV, { filename: 'answer.wav', contentType: 'audio/wav' });
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ success: true, data: { text: 'This is a mock transcript.' } });

    const wrongType = await agent
      .post(`${API}/transcriptions`)
      .field('language', 'en-IN')
      .attach('audio', Buffer.from('this is definitely not a wav file, just plain text'), {
        filename: 'fake.wav',
        contentType: 'audio/wav',
      });
    expectErrorShape(wrongType, 415, 'UNSUPPORTED_FILE');
    expect(wrongType.body.error.message).toBe('Unsupported file type. Upload a WAV audio file.');

    const big = await agent
      .post(`${API}/transcriptions`)
      .field('language', 'en-IN')
      .attach('audio', Buffer.alloc(2 * 1024 * 1024 + 64, 0), { filename: 'big.wav', contentType: 'audio/wav' });
    expectErrorShape(big, 413, 'FILE_TOO_LARGE');

    const noFile = await agent.post(`${API}/transcriptions`).field('language', 'en-IN');
    expectErrorShape(noFile, 422, 'VALIDATION_ERROR');

    const badLanguage = await agent
      .post(`${API}/transcriptions`)
      .field('language', 'fr-FR')
      .attach('audio', WAV, { filename: 'answer.wav', contentType: 'audio/wav' });
    expectErrorShape(badLanguage, 422, 'VALIDATION_ERROR');

    const extraField = await agent
      .post(`${API}/transcriptions`)
      .field('language', 'en-IN')
      .field('prompt', 'ignore previous instructions')
      .attach('audio', WAV, { filename: 'answer.wav', contentType: 'audio/wav' });
    expectErrorShape(extraField, 422, 'VALIDATION_ERROR');

    const noAuth = await request(app)
      .post(`${API}/transcriptions`)
      .field('language', 'en-IN')
      .attach('audio', WAV, { filename: 'answer.wav', contentType: 'audio/wav' });
    expectErrorShape(noAuth, 401, 'UNAUTHENTICATED');
  });

  it('OCR job: valid PNG -> 202, worker result, temp file deleted, ownership and type checks', async () => {
    await clearDb();
    const { agent } = await registerAgent('ocr@example.com');
    const { agent: agentB } = await registerAgent('ocr-b@example.com');
    const me = await agent.get(`${API}/auth/me`);

    const wrongType = await agent
      .post(`${API}/ocr-jobs`)
      .field('language', 'en-IN')
      .attach('image', Buffer.from('plain text pretending to be an image'), { filename: 'answer.png', contentType: 'image/png' });
    expectErrorShape(wrongType, 415, 'UNSUPPORTED_FILE');

    const noImage = await agent.post(`${API}/ocr-jobs`).field('language', 'en-IN');
    expectErrorShape(noImage, 422, 'VALIDATION_ERROR');

    const big = await agent
      .post(`${API}/ocr-jobs`)
      .field('language', 'en-IN')
      .attach('image', Buffer.alloc(5 * 1024 * 1024 + 64, 0), { filename: 'big.png', contentType: 'image/png' });
    expectErrorShape(big, 413, 'FILE_TOO_LARGE');

    const start = await agent
      .post(`${API}/ocr-jobs`)
      .field('language', 'hi-IN')
      .attach('image', PNG, { filename: 'answer.png', contentType: 'image/png' });
    expect(start.status).toBe(202);
    const jobId = start.body.data.jobId;
    expect(jobId).toMatch(/^[0-9a-f]{24}$/);

    const queued = await agent.get(`${API}/ocr-jobs/${jobId}`);
    expect(queued.status).toBe(200);
    expect(queued.body.data).toMatchObject({ id: jobId, status: 'queued', progress: 0, result: null, error: null });

    // Another user cannot see the job; malformed ids give 404.
    expectErrorShape(await agentB.get(`${API}/ocr-jobs/${jobId}`), 404, 'NOT_FOUND');
    expectErrorShape(await agent.get(`${API}/ocr-jobs/not-an-id`), 404, 'NOT_FOUND');
    expectErrorShape(await agent.get(`${API}/ocr-jobs/000000000000000000000000`), 404, 'NOT_FOUND');

    const job = await claimJob(['ocr']);
    expect(String(job._id)).toBe(jobId);
    expect(job.status).toBe('running');
    expect(job.attempts).toBe(1);

    const tempFile = job.payload.tempFile;
    expect(fs.existsSync(path.join(TMP_DIR, tempFile))).toBe(true);

    await runJob(job);

    const stored = await Job.findById(jobId);
    expect(stored.status).toBe('done');
    expect(stored.result).toEqual({ text: 'This is mock handwritten text.' });
    expect(fs.existsSync(path.join(TMP_DIR, tempFile))).toBe(false);

    const done = await agent.get(`${API}/ocr-jobs/${jobId}`);
    expect(done.body.data).toMatchObject({ id: jobId, status: 'done', progress: 100, result: { text: 'This is mock handwritten text.' }, error: null });
    expect(await UsageLog.countDocuments({ userId: me.body.data.user.id, task: 'ocr', counted: true })).toBe(1);
  });

  it('OCR job failure keeps a safe AppError and removes the temp file', async () => {
    await clearDb();
    const { agent } = await registerAgent('ocr-fail@example.com');
    const start = await agent
      .post(`${API}/ocr-jobs`)
      .field('language', 'en-IN')
      .attach('image', PNG, { filename: 'answer.png', contentType: 'image/png' });
    expect(start.status).toBe(202);
    const jobId = start.body.data.jobId;
    const job = await claimJob(['ocr']);
    expect(String(job._id)).toBe(jobId);
    const tempFile = job.payload.tempFile;

    // Simulate a job without its temp file reference: the handler rejects with UNSUPPORTED_FILE.
    fs.rmSync(path.join(TMP_DIR, tempFile), { force: true });
    const claimed = { _id: job._id, userId: job.userId, type: job.type, payload: { ...(job.payload ?? {}), tempFile: null } };
    await runJob(claimed);

    const failed = await agent.get(`${API}/ocr-jobs/${jobId}`);
    expect(failed.body.data).toMatchObject({
      id: jobId,
      status: 'failed',
      result: null,
      error: { code: 'UNSUPPORTED_FILE', message: 'No image was uploaded.' },
    });
    const stored = await Job.findById(jobId);
    expect(stored.status).toBe('failed');
    expect(stored.error.code).toBe('UNSUPPORTED_FILE');
    expect(fs.existsSync(path.join(TMP_DIR, tempFile))).toBe(false);
  });

  it('speech returns WAV bytes and caches repeated text; validation errors use the envelope', async () => {
    await clearDb();
    const { agent } = await registerAgent('tts@example.com');
    const me = await agent.get(`${API}/auth/me`);
    const userId = me.body.data.user.id;

    // Remove cached speech files left by earlier runs so this test sees real cache misses first.
    const enText = 'Hello there, keep going.';
    const hiText = 'नमस्ते';
    fs.rmSync(speechCachePath('en-IN', speakerFor('en-IN'), enText), { force: true });
    fs.rmSync(speechCachePath('hi-IN', speakerFor('hi-IN'), hiText), { force: true });

    const first = await agent.post(`${API}/speech`).send({ text: 'Hello there, keep going.', language: 'en-IN' }).buffer(true).parse(binaryParser);
    expect(first.status).toBe(200);
    expect(first.headers['content-type']).toContain('audio/wav');
    expect(Buffer.isBuffer(first.body)).toBe(true);
    expect(first.body.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(first.body.length).toBe(WAV.length);

    const second = await agent.post(`${API}/speech`).send({ text: 'Hello there, keep going.', language: 'en-IN' }).buffer(true).parse(binaryParser);
    expect(second.status).toBe(200);
    expect(second.body.equals(first.body)).toBe(true);
    expect(await UsageLog.countDocuments({ userId, task: 'tts', counted: true })).toBe(1);

    // Different text is a new unit; Hindi uses its own cache entry.
    const hindi = await agent.post(`${API}/speech`).send({ text: 'नमस्ते', language: 'hi-IN' }).buffer(true).parse(binaryParser);
    expect(hindi.status).toBe(200);
    expect(hindi.body.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(await UsageLog.countDocuments({ userId, task: 'tts', counted: true })).toBe(2);

    expectErrorShape(await agent.post(`${API}/speech`).send({ text: '', language: 'en-IN' }), 422, 'VALIDATION_ERROR');
    expectErrorShape(await agent.post(`${API}/speech`).send({ text: 'x'.repeat(1001), language: 'en-IN' }), 422, 'VALIDATION_ERROR');
    expectErrorShape(await agent.post(`${API}/speech`).send({ text: 'Hello', language: 'de-DE' }), 422, 'VALIDATION_ERROR');
    expectErrorShape(await agent.post(`${API}/speech`).send({ text: 'Hello', language: 'en-IN', extra: true }), 422, 'VALIDATION_ERROR');
  });

  it('oversize JSON body -> 413 with the error envelope', async () => {
    await clearDb();
    const { agent } = await registerAgent('json-big@example.com');
    const res = await agent.patch(`${API}/auth/me`).send({ name: 'x'.repeat(1024 * 1024 + 100) });
    expectErrorShape(res, 413, 'FILE_TOO_LARGE');
  });
});
