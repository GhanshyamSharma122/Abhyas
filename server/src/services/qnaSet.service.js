import { QnASet } from '../models/QnASet.js';
import { providers } from '../providers/index.js';
import { AppError } from '../utils/AppError.js';
import { SYSTEM } from '../prompts/common.js';
import { buildFollowUpPrompt } from '../prompts/followUp.js';
import { buildFeedbackPrompt } from '../prompts/feedback.js';
import { THRESHOLDS } from '../config/constants.js';
import {
  listSets as listSetsGeneric,
  getSet as getSetGeneric,
  createSet as createSetGeneric,
  createSetFromPdf as createSetFromPdfGeneric,
  patchSet as patchSetGeneric,
  deleteSet as deleteSetGeneric,
  addQuestions as addQuestionsGeneric,
  listSetAttempts as listSetAttemptsGeneric,
  isId,
} from './quiz.service.js';
import { gradeAnswer, pointInstructions } from './grading.service.js';

export const listSets = (userId, query) => listSetsGeneric('qna', userId, query);
export const getSet = (userId, id) => getSetGeneric('qna', userId, id);
export const createSet = (userId, body) => createSetGeneric('qna', userId, body);
export const createSetFromPdf = (userId, fields, file) => createSetFromPdfGeneric('qna', userId, fields, file);
export const patchSet = (userId, id, body) => patchSetGeneric('qna', userId, id, body);
export const deleteSet = (userId, id) => deleteSetGeneric('qna', userId, id);
export const addQuestions = (userId, id, body) => addQuestionsGeneric('qna', userId, id, body);
export const listSetAttempts = (userId, id) => listSetAttemptsGeneric('qna', userId, id);

export async function submitQnaAttempt(userId, user, setId, body) {
  if (!isId(String(setId))) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  const set = await QnASet.findOne({ _id: setId, ownerId: userId });
  if (!set) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  if (!isId(String(body.questionId))) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  const question = set.questions.id(body.questionId) ?? set.questions.find((q) => String(q._id) === body.questionId);
  if (!question) throw new AppError(404, 'NOT_FOUND', 'Not found.');

  const result = await gradeAnswer({
    userId,
    user,
    set,
    question,
    userAnswer: body.userAnswer,
    inputMode: body.inputMode,
  });
  const status = result.attemptId === null ? 200 : 201;
  return { status, result };
}

export async function followUp(userId, setId, body) {
  if (!isId(String(setId))) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  const set = await QnASet.findOne({ _id: setId, ownerId: userId });
  if (!set) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  const question = set.questions.id(body.questionId) ?? set.questions.find((q) => String(q._id) === body.questionId);
  if (!question) throw new AppError(404, 'NOT_FOUND', 'Not found.');

  const { text } = await providers.llm.generate({
    system: SYSTEM,
    prompt: buildFollowUpPrompt({ language: set.language, question: question.question, missedPoint: body.missedPoint }),
    maxTokens: 150,
    temperature: 0.5,
    userId,
    interactive: true,
  });
  const out = String(text ?? '').trim();
  if (!out) throw new AppError(502, 'AI_UNAVAILABLE', 'The AI service is unavailable. Please try again.');
  return { question: out };
}

function normalizeProb(value) {
  const p = Number(value);
  if (!Number.isFinite(p)) return 0;
  return Math.min(1, Math.max(0, p));
}

export async function followUpGrade(userId, user, setId, body) {
  if (!isId(String(setId))) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  const set = await QnASet.findOne({ _id: setId, ownerId: userId });
  if (!set) throw new AppError(404, 'NOT_FOUND', 'Not found.');

  const question =
    set.questions.find((q) => (q.keyPoints ?? []).some((kp) => kp.text === body.missedPoint)) ?? null;
  const state = {
    question: question?.question ?? body.followUp,
    benchmark_answer: question?.answer ?? body.missedPoint,
    student_answer: body.userAnswer,
  };

  let covered = false;
  let contradiction = 0;
  try {
    const { answers } = await providers.decision.decide({
      state,
      questions: {
        p0: { type: 'noul', instructions: pointInstructions(body.missedPoint) },
        contradiction: {
          type: 'noul',
          instructions: 'Does student_answer state something that contradicts benchmark_answer?',
        },
      },
      userId,
      interactive: true,
    });
    const t = THRESHOLDS[user.settings?.gradingMode ?? 'balanced'];
    covered = normalizeProb(answers?.p0) >= t.full;
    contradiction = normalizeProb(answers?.contradiction);
  } catch {
    throw new AppError(502, 'AI_UNAVAILABLE', 'The AI service is unavailable. Please try again.');
  }

  let feedback = '';
  try {
    const { text } = await providers.llm.generate({
      system: SYSTEM,
      prompt: buildFeedbackPrompt({
        language: set.language,
        level: set.level ?? 'college',
        question: state.question,
        covered: covered ? [body.missedPoint] : [],
        missing: covered ? [] : [body.missedPoint],
        contradiction: contradiction >= 0.7,
        userAnswer: body.userAnswer,
      }),
      maxTokens: 200,
      temperature: 0.3,
      userId,
      interactive: true,
    });
    feedback = String(text ?? '').trim();
  } catch {
    feedback = '';
  }

  return { covered, feedback };
}
