import mongoose from 'mongoose';
import request from 'supertest';
import { expect } from 'vitest';
import { app } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Quiz } from '../src/models/Quiz.js';
import { QnASet } from '../src/models/QnASet.js';
import { QuizAttempt } from '../src/models/QuizAttempt.js';
import { QnAAttempt } from '../src/models/QnAAttempt.js';
import { Mistake } from '../src/models/Mistake.js';
import { Job } from '../src/models/Job.js';
import { TutorSession } from '../src/models/TutorSession.js';

export const API = '/api/v1';

// API tests run against a disposable MongoDB started with Docker:
//   docker run -d --name abhyas-mongo -p 127.0.0.1:27017:27017 mongo:latest
// Each test file gets its own database and drops it when done.
let dbCounter = 0;

export async function startDb() {
  const base = process.env.TEST_MONGO_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
  const dbName = `abhyas_test_${process.pid}_${(dbCounter += 1)}`;
  try {
    await mongoose.connect(base, { dbName, serverSelectionTimeoutMS: 5000 });
  } catch (err) {
    throw new Error(
      `Cannot connect to MongoDB at ${base}. Start it with Docker first: docker run -d --name abhyas-mongo -p 127.0.0.1:27017:27017 mongo:latest (${err.message})`,
    );
  }
  await Promise.all([
    User.init(),
    Quiz.init(),
    QnASet.init(),
    QuizAttempt.init(),
    QnAAttempt.init(),
    Mistake.init(),
    Job.init(),
    TutorSession.init(),
  ]);
}

export async function stopDb() {
  const db = mongoose.connection.db;
  if (db) await db.dropDatabase().catch(() => {});
  await mongoose.disconnect();
}

export async function clearDb() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

export async function registerAgent(email = `user-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`) {
  const agent = request.agent(app);
  const res = await agent.post(`${API}/auth/register`).send({ name: 'Test User', email, password: 'password123' });
  return { agent, res, email };
}

export function expectErrorShape(res, status, code) {
  expect(res.status).toBe(status);
  expect(res.body.success).toBe(false);
  expect(res.body.error).toBeTruthy();
  expect(typeof res.body.error.code).toBe('string');
  expect(typeof res.body.error.message).toBe('string');
  expect(Array.isArray(res.body.error.details)).toBe(true);
  if (code) expect(res.body.error.code).toBe(code);
  const text = JSON.stringify(res.body);
  expect(text).not.toMatch(/stack|node_modules|\\bat .*\\.js:/);
}

export async function waitForJob(agent, jobId, { timeoutMs = 15000, intervalMs = 100 } = {}) {
  const started = Date.now();
  let last = null;
  while (Date.now() - started < timeoutMs) {
    const res = await agent.get(`${API}/generation-jobs/${jobId}`);
    if (res.status !== 200) return res;
    last = res;
    if (res.body.data.status === 'done' || res.body.data.status === 'failed') return res;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`Job ${jobId} did not finish in ${timeoutMs}ms (last status: ${last?.body?.data?.status})`);
}

export function quizBody(questions, overrides = {}) {
  return {
    title: 'Plant Quiz',
    subject: 'Biology',
    level: 'college',
    language: 'en-IN',
    source: { type: 'manual', questions },
    ...overrides,
  };
}

export function mcq(overrides = {}) {
  return {
    question: 'Which gas do plants take in for photosynthesis?',
    options: ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Hydrogen'],
    correctIndex: 1,
    explanation: 'Plants take in carbon dioxide.',
    ...overrides,
  };
}

export function qnaBody(questions, overrides = {}) {
  return {
    title: 'Plant Q&A',
    subject: 'Biology',
    level: 'college',
    language: 'en-IN',
    source: { type: 'manual', questions },
    ...overrides,
  };
}

export function qa(overrides = {}) {
  return {
    question: 'What is photosynthesis?',
    answer: 'Plants make food using sunlight.',
    keywords: ['photosynthesis', 'sunlight'],
    keyPoints: [{ text: 'mock point', weight: 1 }],
    ...overrides,
  };
}
