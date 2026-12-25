import path from 'node:path';
import mongoose from 'mongoose';
import { Quiz } from '../models/Quiz.js';
import { QnASet } from '../models/QnASet.js';
import { Job } from '../models/Job.js';
import { providers } from '../providers/index.js';
import { textPlan, topicPlan } from '../utils/chunk.js';
import { parseJsonArray } from '../utils/json.js';
import { normalize } from '../utils/sentences.js';
import { SYSTEM, harderExtra } from '../prompts/common.js';
import { buildQuizPrompt } from '../prompts/quiz.js';
import { buildQnaPrompt } from '../prompts/qna.js';
import { mcqSchema, qaSchema, validateItem } from '../middlewares/validate.js';
import { preparePdfSource } from './pdf.service.js';
import { TMP_DIR } from '../middlewares/upload.js';
import { AppError } from '../utils/AppError.js';
import { MAX_SOURCE_CHARS } from '../config/constants.js';

const JOB_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function shuffleOptions(question) {
  const options = [...question.options];
  let correctIndex = question.correctIndex;
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
    if (correctIndex === i) correctIndex = j;
    else if (correctIndex === j) correctIndex = i;
  }
  return { ...question, options, correctIndex };
}

export async function createGenerationJob({ userId, kind, append = false, setId, fields, count, tempFile = null }) {
  const payload = {
    setId: setId ? String(setId) : String(new mongoose.Types.ObjectId()),
    kind,
    append,
    title: fields.title,
    subject: fields.subject,
    level: fields.level ?? 'college',
    language: fields.language,
    sourceType: fields.sourceType,
    sourceText: fields.sourceText ?? '',
    difficulty: fields.difficulty ?? 'mixed',
    count: Number(count),
    avoid: fields.avoid ?? [],
    tempFile: tempFile ?? null,
  };
  return Job.create({
    userId,
    type: kind === 'quiz' ? 'generate_quiz' : 'generate_qna',
    payload,
    expiresAt: new Date(Date.now() + JOB_TTL_MS),
  });
}

export async function getGenerationJob(userId, id) {
  if (typeof id !== 'string' || !/^[0-9a-fA-F]{24}$/.test(id)) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  const job = await Job.findOne({ _id: id, userId, type: { $in: ['generate_quiz', 'generate_qna'] } });
  if (!job) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  const result =
    job.status === 'done' && job.result
      ? { setId: job.result.setId, added: job.result.added, requested: job.result.requested }
      : null;
  return {
    id: String(job._id),
    status: job.status,
    progress: job.progress,
    result,
    error: job.error ? { code: job.error.code, message: job.error.message } : null,
  };
}

async function finishJob(job, result) {
  await Job.updateOne(
    { _id: job._id },
    { $set: { status: 'done', progress: 100, result }, $unset: { error: '' } },
  );
}

export async function processGeneration(job) {
  const p = job.payload ?? {};
  const kind = p.kind === 'qna' ? 'qna' : 'quiz';
  const Model = kind === 'quiz' ? Quiz : QnASet;
  const itemSchema = kind === 'quiz' ? mcqSchema : qaSchema;
  const count = Number(p.count);

  let set = await Model.findById(p.setId);

  // No duplicates on re-run (§12.1): the set write already carries this job's id.
  if (set?.lastJob?.id && String(set.lastJob.id) === String(job._id)) {
    await finishJob(job, { setId: String(set._id), added: set.lastJob.added ?? 0, requested: count });
    return;
  }
  if (p.append && !set) throw new AppError(404, 'NOT_FOUND', 'This set no longer exists.');

  const isTopic = p.sourceType === 'topic';
  let sourceText = p.sourceText ?? '';
  if (p.sourceType === 'pdf' && !p.append) {
    if (!p.tempFile) throw new AppError(422, 'NO_TEXT_FOUND', 'No readable text was found in this PDF.');
    sourceText = await preparePdfSource({
      filePath: path.join(TMP_DIR, p.tempFile),
      language: p.language,
      userId: job.userId,
    });
  }
  if (!isTopic && !String(sourceText).trim()) {
    throw new AppError(422, 'VALIDATION_ERROR', 'This set has no source text.');
  }

  const plan = isTopic ? topicPlan(kind, count, sourceText) : textPlan(kind, count, sourceText);
  const avoid = [...(p.avoid ?? []), ...((set?.questions ?? []).map((q) => q.question))];
  const extra = harderExtra(avoid);
  const seen = new Set(avoid.map((q) => normalize(q).toLowerCase()));
  const collected = [];
  const totalBatches = Math.max(1, plan.chunks.length);
  let done = 0;

  for (const chunk of plan.chunks) {
    if (collected.length >= plan.target) break;
    const batchCount = Math.min(plan.perBatch, plan.target - collected.length);
    const prompt =
      kind === 'quiz'
        ? buildQuizPrompt({
            level: p.level,
            language: p.language,
            count: batchCount,
            chunk,
            extra,
            isTopic,
            difficulty: p.difficulty ?? 'mixed',
          })
        : buildQnaPrompt({ level: p.level, language: p.language, count: batchCount, chunk, extra });

    let valid = [];
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const { text } = await providers.llm.generate({
          system: SYSTEM,
          prompt,
          // Ten MCQs contain substantially more JSON than five Q&A items.
          // Leave room for Sarvam's reasoning tokens and the complete array.
          maxTokens: kind === 'quiz' && batchCount >= 10 ? 8000 : 4000,
          temperature: 0.7,
          userId: job.userId,
          interactive: false,
        });
        const arr = parseJsonArray(text);
        const out = [];
        for (const raw of arr) {
          const { error, value } = validateItem(itemSchema, raw);
          if (!error) out.push(value);
        }
        valid = out;
      } catch (err) {
        if (err instanceof AppError) throw err;
        valid = [];
      }
      if (valid.length) break;
    }

    for (const q of valid) {
      if (collected.length >= plan.target) break;
      const key = normalize(q.question).toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      if (kind === 'quiz') {
        collected.push({
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation ?? '',
        });
      } else {
        collected.push({
          question: q.question,
          answer: q.answer,
          keywords: q.keywords ?? [],
          keyPoints: (q.keyPoints ?? []).map((kp) => ({ text: kp.text, weight: kp.weight ?? 1 })),
        });
      }
    }

    done += 1;
    const progress = Math.round((100 * Math.min(done, totalBatches)) / totalBatches);
    await Job.updateOne({ _id: job._id }, { $set: { progress } });
  }

  if (collected.length === 0) {
    throw new AppError(502, 'AI_UNAVAILABLE', 'Could not generate questions. Please try again.');
  }

  const finalQuestions = kind === 'quiz' ? collected.map(shuffleOptions) : collected;
  const storedSource = String(sourceText).slice(0, MAX_SOURCE_CHARS);

  if (set) {
    set.questions.push(...finalQuestions);
    set.lastJob = { id: job._id, added: finalQuestions.length };
    await set.save();
  } else {
    try {
      set = await Model.create({
        _id: p.setId,
        ownerId: job.userId,
        title: p.title,
        subject: p.subject,
        level: p.level ?? 'college',
        language: p.language,
        sourceType: p.sourceType,
        sourceText: storedSource,
        questions: finalQuestions,
        lastJob: { id: job._id, added: finalQuestions.length },
      });
    } catch (err) {
      if (err?.code === 11000) {
        set = await Model.findById(p.setId);
        if (set?.lastJob?.id && String(set.lastJob.id) === String(job._id)) {
          await finishJob(job, { setId: String(set._id), added: set.lastJob.added ?? 0, requested: count });
          return;
        }
      }
      throw err;
    }
  }

  await finishJob(job, { setId: String(set._id), added: finalQuestions.length, requested: count });
}
