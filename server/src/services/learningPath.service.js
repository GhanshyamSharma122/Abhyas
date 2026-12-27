import mongoose from 'mongoose';
import Joi from 'joi';
import { LearningPath } from '../models/LearningPath.js';
import { CONTRADICTION_THRESHOLD } from '../config/constants.js';
import { providers } from '../providers/index.js';
import { consume } from './usage.service.js';
import { recordMissedPoints } from './today.service.js';
import {
  CONTRADICTION_INSTRUCTIONS,
  gradeFromProbabilities,
  llmFeedback,
  pointInstructions,
} from './grading.service.js';
import { SYSTEM } from '../prompts/common.js';
import { buildPathOutlinePrompt, buildPathStepPrompt, levelLabel } from '../prompts/learningPath.js';
import { parseJsonObject } from '../utils/json.js';
import { AppError } from '../utils/AppError.js';

export const PASS_SCORE = 6;
export const LISTEN_TAP_PASS_CORRECT = 2;

const LISTEN_TAP_RE = /\b(alphabet|alphabets|letters|phonics|early\s*reader|learn\s*to\s*read|abc|vowels?|consonants?|syllables?|akshara|varnamala|barakhadi|swar|vyanjan|spell|spelling)\b|वर्णमाला|अक्षर|स्वर|व्यंजन|बाराखडी|অ\s*আ|ক\s*খ/i;
const FAST_CHANGING_RE = /\b(news|current\s*affairs|latest|recent|today|2025|2026|2027|stock|stocks|crypto|cryptocurrency|bitcoin|election|elections|tax|taxes|budget|policy|policies|regulation|laws?|price|prices|rates?|tariff|tariffs|ai\s+model|release|version|framework)\b/i;

export function detectListenTap(topic) {
  return LISTEN_TAP_RE.test(String(topic ?? ''));
}

export function detectFastChanging(topic) {
  return FAST_CHANGING_RE.test(String(topic ?? ''));
}

function assertObjectId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(404, 'NOT_FOUND', 'Not found.');
  }
}

const outlineStepSchema = Joi.object({
  title: Joi.string().trim().min(1).max(140).required(),
  goal: Joi.string().trim().allow('').max(300).default(''),
});

const outlineSchema = Joi.object({
  mode: Joi.string().valid('standard', 'listen_tap').default('standard'),
  fastChanging: Joi.boolean().default(false),
  steps: Joi.array().items(outlineStepSchema).min(5).max(7).required(),
});

const stepMcqSchema = Joi.object({
  question: Joi.string().trim().min(1).max(500).required(),
  spokenText: Joi.string().trim().allow('').max(300).default(''),
  options: Joi.array().items(Joi.string().trim().min(1).max(300).required()).length(4).required(),
  correctIndex: Joi.number().integer().min(0).max(3).required(),
  explanation: Joi.string().trim().allow('').max(500).default(''),
});

const stepKeyPointSchema = Joi.object({
  text: Joi.string().trim().min(1).max(500).required(),
  weight: Joi.number().integer().min(1).max(3).default(1),
});

const standardStepSchema = Joi.object({
  lesson: Joi.string().trim().min(1).max(3000).required(),
  example: Joi.string().trim().min(1).max(1000).required(),
  mcqs: Joi.array().items(stepMcqSchema).length(3).required(),
  explainPrompt: Joi.string().trim().min(1).max(500).required(),
  benchmarkAnswer: Joi.string().trim().min(1).max(2000).required(),
  keyPoints: Joi.array().items(stepKeyPointSchema).min(1).max(6).required(),
});

const listenTapStepSchema = Joi.object({
  lesson: Joi.string().trim().min(1).max(3000).required(),
  example: Joi.string().trim().min(1).max(1000).required(),
  mcqs: Joi.array().items(stepMcqSchema).length(3).required(),
});

function summarizePath(doc) {
  const steps = doc.steps ?? [];
  const completedCount = steps.filter((s) => s.completed).length;
  const next = steps.find((s) => !s.completed);
  return {
    id: String(doc._id),
    topic: doc.topic,
    level: doc.level,
    language: doc.language,
    mode: doc.mode,
    fastChanging: Boolean(doc.fastChanging),
    stepCount: steps.length,
    completedCount,
    nextStepIndex: next ? next.index : null,
    nextStepTitle: next ? next.title : null,
    updatedAt: doc.updatedAt,
  };
}

export async function listPaths(userId) {
  const docs = await LearningPath.find({ ownerId: userId }).sort({ updatedAt: -1 }).limit(50);
  return docs.map(summarizePath);
}

export async function getPath(userId, id) {
  assertObjectId(id);
  const doc = await LearningPath.findOne({ _id: id, ownerId: userId });
  if (!doc) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  return doc;
}

export async function deletePath(userId, id) {
  assertObjectId(id);
  const res = await LearningPath.deleteOne({ _id: id, ownerId: userId });
  if (res.deletedCount === 0) throw new AppError(404, 'NOT_FOUND', 'Not found.');
}

function clampWordCount(text, maxWords = 200) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  return `${words.slice(0, maxWords).join(' ')}…`;
}

export async function createPath({ userId, topic, level, language }) {
  await consume(userId, 'generate');

  const { text } = await providers.llm.generate({
    system: SYSTEM,
    prompt: buildPathOutlinePrompt({ topic, level, language }),
    maxTokens: 1500,
    temperature: 0.6,
    userId,
    interactive: true,
  });

  let parsed;
  try {
    parsed = parseJsonObject(text);
  } catch {
    throw new AppError(502, 'AI_UNAVAILABLE', 'Could not create a learning path right now. Please try again.');
  }

  const { error, value } = outlineSchema.validate(parsed, { abortEarly: false, stripUnknown: true, convert: true });
  if (error) {
    throw new AppError(502, 'AI_UNAVAILABLE', 'Could not create a learning path right now. Please try again.');
  }

  const mode = value.mode === 'listen_tap' || detectListenTap(topic) ? 'listen_tap' : 'standard';
  const fastChanging = Boolean(value.fastChanging) || detectFastChanging(topic);

  const steps = value.steps.map((s, index) => ({
    index,
    title: s.title,
    goal: s.goal,
    mode,
    generated: false,
  }));

  return LearningPath.create({
    ownerId: userId,
    topic,
    level,
    language,
    mode,
    fastChanging,
    steps,
  });
}

export async function openStep({ userId, id, stepIndex }) {
  const doc = await getPath(userId, id);
  const step = doc.steps.find((s) => s.index === stepIndex);
  if (!step) throw new AppError(404, 'NOT_FOUND', 'Step not found.');

  if (step.generated) {
    return { step: step.toJSON(), path: doc.toJSON() };
  }

  await consume(userId, 'generate');

  const { text } = await providers.llm.generate({
    system: SYSTEM,
    prompt: buildPathStepPrompt({
      topic: doc.topic,
      level: doc.level,
      language: doc.language,
      stepTitle: step.title,
      stepGoal: step.goal,
      mode: step.mode,
    }),
    maxTokens: 2500,
    temperature: 0.6,
    userId,
    interactive: true,
  });

  let parsed;
  try {
    parsed = parseJsonObject(text);
  } catch {
    throw new AppError(502, 'AI_UNAVAILABLE', 'Could not generate this lesson right now. Please try again.');
  }

  const schema = step.mode === 'listen_tap' ? listenTapStepSchema : standardStepSchema;
  const { error, value } = schema.validate(parsed, { abortEarly: false, stripUnknown: true, convert: true });
  if (error) {
    throw new AppError(502, 'AI_UNAVAILABLE', 'Could not generate this lesson right now. Please try again.');
  }

  step.lesson = clampWordCount(value.lesson, 200);
  step.example = value.example;
  step.mcqs = value.mcqs.map((q) => ({
    question: q.question,
    spokenText: q.spokenText || (step.mode === 'listen_tap' ? q.options[q.correctIndex] : ''),
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
  }));

  if (step.mode === 'standard') {
    step.explainPrompt = value.explainPrompt;
    step.benchmarkAnswer = value.benchmarkAnswer;
    step.keyPoints = value.keyPoints;
  }
  step.generated = true;
  await doc.save();

  return { step: step.toJSON(), path: doc.toJSON() };
}

export async function submitStepQuiz({ userId, id, stepIndex, answers }) {
  const doc = await getPath(userId, id);
  const step = doc.steps.find((s) => s.index === stepIndex);
  if (!step || !step.generated) throw new AppError(404, 'NOT_FOUND', 'Step not found.');

  if (answers.length !== step.mcqs.length) {
    throw new AppError(422, 'VALIDATION_ERROR', `Expected ${step.mcqs.length} answers.`);
  }

  let score = 0;
  const results = step.mcqs.map((q, i) => {
    const selectedIndex = answers[i];
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) score += 1;
    return {
      selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
      explanation: q.explanation ?? '',
    };
  });

  step.lastQuizScore = score;
  let passed = false;
  if (step.mode === 'listen_tap') {
    passed = score >= LISTEN_TAP_PASS_CORRECT;
    step.lastScore = Math.round((score / step.mcqs.length) * 10);
    if (passed && !step.completed) {
      step.completed = true;
      step.completedAt = new Date();
    }
  }
  await doc.save();

  return {
    score,
    total: step.mcqs.length,
    results,
    completed: step.completed,
    passed,
    step: step.toJSON(),
  };
}

export async function submitStepExplain({ userId, user, id, stepIndex, userAnswer }) {
  const doc = await getPath(userId, id);
  const step = doc.steps.find((s) => s.index === stepIndex);
  if (!step || !step.generated || step.mode !== 'standard') {
    throw new AppError(404, 'NOT_FOUND', 'Step not found.');
  }

  if (String(userAnswer ?? '').trim() === '') {
    return {
      score: 0,
      covered: [],
      missing: [],
      feedback: 'No answer provided.',
      completed: step.completed,
      passed: false,
      step: step.toJSON(),
    };
  }

  await consume(userId, 'grade');
  const gradingMode = user?.settings?.gradingMode ?? 'balanced';
  const points = step.keyPoints.map((p) => ({ text: p.text, weight: p.weight }));

  const questions = {};
  points.forEach((pt, i) => {
    questions[`p${i}`] = { type: 'noul', instructions: pointInstructions(pt.text) };
  });
  questions.contradiction = { type: 'noul', instructions: CONTRADICTION_INSTRUCTIONS };

  let pointProbs;
  let contradiction;
  try {
    const { answers } = await providers.decision.decide({
      state: {
        question: step.explainPrompt || step.title,
        benchmark_answer: step.benchmarkAnswer,
        student_answer: userAnswer,
      },
      questions,
      userId,
      interactive: true,
    });
    pointProbs = points.map((_, i) => Number(answers?.[`p${i}`] ?? 0));
    contradiction = Number(answers?.contradiction ?? 0);
  } catch {
    return {
      score: null,
      covered: [],
      missing: [],
      feedback: 'Could not grade this answer automatically. Please try again.',
      completed: step.completed,
      passed: false,
      step: step.toJSON(),
    };
  }

  const graded = gradeFromProbabilities(points, pointProbs, contradiction, gradingMode);
  const feedback = await llmFeedback({
    userId,
    language: doc.language,
    level: levelLabel(doc.level),
    question: step.explainPrompt || step.title,
    covered: graded.covered,
    missing: graded.missing,
    contradiction: contradiction >= CONTRADICTION_THRESHOLD,
    userAnswer,
  });

  const passed = graded.score >= PASS_SCORE;
  step.lastScore = graded.score;
  step.lastCovered = graded.covered;
  step.lastMissed = graded.missing;
  step.lastFeedback = feedback;
  if (passed && !step.completed) {
    step.completed = true;
    step.completedAt = new Date();
  }
  await doc.save();

  if (graded.missing.length > 0) {
    try {
      await recordMissedPoints({
        userId,
        points: graded.missing,
        prompt: step.explainPrompt || step.title,
        sourceLabel: doc.topic,
        language: doc.language,
      });
    } catch {
      // review tracking must never break grading
    }
  }

  return {
    score: graded.score,
    covered: graded.covered,
    missing: graded.missing,
    feedback,
    completed: step.completed,
    passed,
    step: step.toJSON(),
  };
}
