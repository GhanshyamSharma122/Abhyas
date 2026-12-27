import fs from 'node:fs';
import { Quiz } from '../models/Quiz.js';
import { QnASet } from '../models/QnASet.js';
import { QuizAttempt } from '../models/QuizAttempt.js';
import { QnAAttempt } from '../models/QnAAttempt.js';
import { Mistake } from '../models/Mistake.js';
import { consume } from './usage.service.js';
import { createGenerationJob, shuffleOptions } from './generation.service.js';
import { questionHash } from '../utils/hash.js';
import { AppError } from '../utils/AppError.js';

export const MODELS = { quiz: Quiz, qna: QnASet };

export function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isId(id) {
  return typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id);
}

export function serializeSet(set) {
  const obj = set.toJSON ? set.toJSON() : { ...set };
  const hasSource = typeof set.sourceText === 'string' && set.sourceText.trim().length > 0;
  delete obj.sourceText;
  delete obj.lastJob;
  delete obj.sampleKey;
  delete obj.ownerId;
  obj.hasSource = hasSource;
  return obj;
}

async function findOwned(kind, userId, id) {
  if (!isId(String(id))) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  const set = await MODELS[kind].findOne({ _id: id, ownerId: userId });
  if (!set) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  return set;
}

export async function listSets(kind, userId, { page, limit, subject, search }) {
  const filter = { ownerId: userId };
  if (subject) filter.subject = new RegExp(`^${escapeRegex(subject)}$`, 'i');
  if (search) filter.title = new RegExp(escapeRegex(search), 'i');
  const [docs, total] = await Promise.all([
    MODELS[kind]
      .find(filter)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    MODELS[kind].countDocuments(filter),
  ]);
  const data = docs.map((d) => ({
    id: String(d._id),
    title: d.title,
    subject: d.subject,
    level: d.level,
    language: d.language,
    sourceType: d.sourceType,
    questionCount: d.questions.length,
    updatedAt: d.updatedAt,
  }));
  return { data, meta: { page, limit, total } };
}

export async function getSet(kind, userId, id) {
  const set = await findOwned(kind, userId, id);
  return serializeSet(set);
}

function cleanQuestion(kind, q, shuffle) {
  if (kind === 'quiz') {
    const item = {
      question: q.question,
      options: [...q.options],
      correctIndex: q.correctIndex,
      explanation: q.explanation ?? '',
    };
    return shuffle ? shuffleOptions(item) : item;
  }
  return {
    question: q.question,
    answer: q.answer,
    keywords: [...(q.keywords ?? [])],
    keyPoints: (q.keyPoints ?? []).map((kp) => ({ text: kp.text, weight: kp.weight ?? 1 })),
  };
}

export async function createSet(kind, userId, body) {
  const Model = MODELS[kind];
  const src = body.source;
  const base = {
    ownerId: userId,
    title: body.title,
    subject: body.subject,
    level: body.level ?? 'college',
    language: body.language,
  };

  if (src.type === 'manual' || src.type === 'json') {
    const questions = src.questions.map((q) => cleanQuestion(kind, q, kind === 'quiz'));
    const set = await Model.create({ ...base, sourceType: src.type, sourceText: '', questions });
    return { status: 201, set: serializeSet(set) };
  }
  if (src.type === 'pdf') {
    throw new AppError(422, 'VALIDATION_ERROR', 'A PDF source needs a file upload.', [
      { field: 'source.type', message: 'pdf requires a file upload' },
    ]);
  }

  let sourceText = '';
  let difficulty = 'mixed';
  if (src.type === 'text') sourceText = src.text;
  if (src.type === 'topic') {
    sourceText = src.topic;
    difficulty = src.difficulty ?? 'mixed';
  }

  await consume(userId, 'generate');
  const job = await createGenerationJob({
    userId,
    kind,
    fields: { ...base, sourceType: src.type, sourceText, difficulty },
    count: body.count,
  });
  return { status: 202, jobId: String(job._id) };
}

export async function createSetFromPdf(kind, userId, fields, file) {
  try {
    await consume(userId, 'generate');
    const job = await createGenerationJob({
      userId,
      kind,
      fields: {
        title: fields.title,
        subject: fields.subject,
        level: fields.level ?? 'college',
        language: fields.language,
        sourceType: 'pdf',
        sourceText: '',
      },
      count: fields.count,
      tempFile: file.filename,
    });
    return { jobId: String(job._id) };
  } catch (err) {
    if (file?.path) await fs.promises.rm(file.path, { force: true }).catch(() => {});
    throw err;
  }
}

export async function patchSet(kind, userId, id, body) {
  const set = await findOwned(kind, userId, id);
  if (body.title !== undefined) set.title = body.title;
  if (body.subject !== undefined) set.subject = body.subject;
  if (body.level !== undefined) set.level = body.level;
  if (body.questions !== undefined) {
    const existingById = new Map(set.questions.map((q) => [String(q._id), q]));
    const next = body.questions.map((item) => {
      const { id: qid, ...data } = item;
      const cleaned = cleanQuestion(kind, data, false);
      if (qid) {
        if (!existingById.has(qid)) {
          throw new AppError(422, 'VALIDATION_ERROR', 'Question not found in this set.', [
            { field: 'questions', message: 'Unknown question id' },
          ]);
        }
        return { _id: existingById.get(qid)._id, ...cleaned };
      }
      return cleaned;
    });
    set.questions = next;
  }
  await set.save();
  return serializeSet(set);
}

export async function deleteSet(kind, userId, id) {
  const set = await findOwned(kind, userId, id);
  if (kind === 'quiz') {
    await QuizAttempt.deleteMany({ userId, quizId: set._id });
    await Mistake.deleteMany({ userId, quizId: set._id });
  } else {
    await QnAAttempt.deleteMany({ userId, setId: set._id });
  }
  await MODELS[kind].deleteOne({ _id: set._id });
}

export async function addQuestions(kind, userId, id, body) {
  const set = await findOwned(kind, userId, id);
  if (body.questions) {
    const added = body.questions.map((q) => cleanQuestion(kind, q, kind === 'quiz'));
    set.questions.push(...added);
    await set.save();
    return { status: 201, set: serializeSet(set) };
  }

  if (typeof set.sourceText !== 'string' || !set.sourceText.trim()) {
    throw new AppError(422, 'VALIDATION_ERROR', 'This set has no source text to generate more questions from.', [
      { field: 'source', message: 'This set has no source text' },
    ]);
  }
  await consume(userId, 'generate');
  const job = await createGenerationJob({
    userId,
    kind,
    append: true,
    setId: set._id,
    fields: {
      title: set.title,
      subject: set.subject,
      level: set.level,
      language: set.language,
      sourceType: set.sourceType,
      sourceText: set.sourceText,
      difficulty: 'mixed',
      avoid: set.questions.map((q) => q.question),
    },
    count: body.count ?? 5,
  });
  return { status: 202, jobId: String(job._id) };
}

export async function listSetAttempts(kind, userId, id) {
  const set = await findOwned(kind, userId, id);
  if (kind === 'quiz') {
    return QuizAttempt.find({ userId, quizId: set._id }).sort({ createdAt: -1 }).limit(200);
  }
  return QnAAttempt.find({ userId, setId: set._id }).sort({ createdAt: -1 }).limit(200);
}

async function recordMistake({ userId, quizId, question, selectedIndex }) {
  const hash = questionHash(question.question);
  const now = new Date();
  const nextReviewAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  await Mistake.updateOne(
    { userId, questionHash: hash },
    {
      $set: {
        quizId,
        questionId: question._id,
        question: question.question,
        options: [...question.options],
        correctIndex: question.correctIndex,
        selectedIndex,
        mastered: false,
        lastWrongAt: now,
        reviewStage: 0,
        nextReviewAt,
      },
      $inc: { wrongCount: 1 },
    },
    { upsert: true },
  );
}

async function markMastered(userId, questionText) {
  await Mistake.updateMany({ userId, questionHash: questionHash(questionText) }, { $set: { mastered: true } });
}

export async function submitQuizAttempt(userId, quizId, body) {
  const quiz = await findOwned('quiz', userId, quizId);
  const byId = new Map(quiz.questions.map((q) => [String(q._id), q]));
  const seen = new Set();
  for (const ans of body.answers) {
    if (!byId.has(ans.questionId)) {
      throw new AppError(422, 'VALIDATION_ERROR', 'Unknown questionId.', [
        { field: 'answers', message: 'Unknown questionId' },
      ]);
    }
    if (seen.has(ans.questionId)) {
      throw new AppError(422, 'VALIDATION_ERROR', 'Duplicate questionId.', [
        { field: 'answers', message: 'Duplicate questionId' },
      ]);
    }
    seen.add(ans.questionId);
  }

  const results = [];
  let score = 0;
  for (const ans of body.answers) {
    const q = byId.get(ans.questionId);
    const isCorrect = ans.selectedIndex !== null && ans.selectedIndex === q.correctIndex;
    if (isCorrect) score += 1;
    results.push({
      questionId: ans.questionId,
      selectedIndex: ans.selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
    });
  }

  for (const r of results) {
    const q = byId.get(r.questionId);
    if (r.isCorrect) {
      await markMastered(userId, q.question);
    } else if (r.selectedIndex !== null) {
      await recordMistake({ userId, quizId: quiz._id, question: q, selectedIndex: r.selectedIndex });
    }
  }

  const total = quiz.questions.length;
  const attempt = await QuizAttempt.create({
    userId,
    quizId: quiz._id,
    answers: results.map((r) => ({
      questionId: r.questionId,
      selectedIndex: r.selectedIndex,
      isCorrect: r.isCorrect,
    })),
    score,
    total,
  });

  return { attemptId: String(attempt._id), score, total, answers: results };
}
