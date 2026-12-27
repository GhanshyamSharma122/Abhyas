import mongoose from 'mongoose';
import Joi from 'joi';
import { TutorSession } from '../models/TutorSession.js';
import { providers } from '../providers/index.js';
import { consume } from './usage.service.js';
import { AppError } from '../utils/AppError.js';
import { parseJsonObject } from '../utils/json.js';
import {
  TUTOR_MAX_STORED_TURNS,
  TUTOR_MAX_TOKENS,
  TUTOR_RECENT_TURNS,
  applyTutorReply,
  countQuestions,
  initTutorState,
  messageRespectsOneQuestion,
  overallPercent,
  resolveFocus,
  weakAreas,
} from './tutorRules.js';
import { buildTutorPrompt, buildTutorSystemPrompt } from '../prompts/socraticTutor.js';

const LANGS = [
  'en-IN', 'hi-IN', 'bn-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'od-IN', 'pa-IN', 'ta-IN', 'te-IN',
  'as-IN', 'ur-IN', 'ne-IN', 'kok-IN', 'ks-IN', 'sd-IN', 'sa-IN', 'sat-IN', 'mni-IN', 'brx-IN', 'mai-IN', 'doi-IN',
];

const replySkillSchema = Joi.object({
  name: Joi.string().trim().min(1).max(120).required(),
  level: Joi.number().integer().min(0).max(5).required(),
  // Some models echo the bookkeeping counters from STATE; ignore them if present.
  checks: Joi.number().integer().min(0).max(50),
  unprompted: Joi.number().integer().min(0).max(50),
});

const replySchema = Joi.object({
  message: Joi.string().trim().min(1).max(4000).required(),
  phase: Joi.string().valid('diagnostic', 'learning', 'final_test', 'complete').required(),
  skills: Joi.array().items(replySkillSchema).min(1).max(12).required(),
  focus: Joi.string().trim().allow('').max(120).required(),
});

const savedSkillSchema = Joi.object({
  name: Joi.string().trim().min(1).max(120).required(),
  level: Joi.number().integer().min(0).max(5).required(),
  checks: Joi.number().integer().min(0).max(50).default(0),
  unprompted: Joi.number().integer().min(0).max(50).default(0),
});

const savedTurnSchema = Joi.object({
  role: Joi.string().valid('tutor', 'student').required(),
  content: Joi.string().max(5000).required(),
  command: Joi.string().allow('').max(20).default(''),
  phase: Joi.string().allow('').max(20).default(''),
  createdAt: Joi.date().default(() => new Date()),
});

const savedStateSchema = Joi.object({
  v: Joi.number().valid(1).required(),
  topic: Joi.string().trim().min(2).max(200).required(),
  level: Joi.string().valid('new', 'some', 'advanced').default('new'),
  language: Joi.string().valid(...LANGS).required(),
  phase: Joi.string().valid('diagnostic', 'learning', 'final_test', 'complete').default('diagnostic'),
  focus: Joi.string().trim().allow('').max(120).default(''),
  skills: Joi.array().items(savedSkillSchema).min(1).max(12).required(),
  diagnosticAnswers: Joi.number().integer().min(0).max(1000).default(0),
  finalTestAnswers: Joi.number().integer().min(0).max(1000).default(0),
  pendingPrompted: Joi.boolean().default(false),
  turns: Joi.array().items(savedTurnSchema).max(TUTOR_MAX_STORED_TURNS).default([]),
});

function assertObjectId(id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError(404, 'NOT_FOUND', 'Not found.');
}

function plainTurn(turn) {
  return {
    role: turn.role,
    content: turn.content,
    command: turn.command ?? '',
    phase: turn.phase ?? '',
    createdAt: turn.createdAt ?? new Date(),
  };
}

/**
 * Parse and validate one model reply. Throws on empty text, invalid JSON,
 * wrong shape, changed subskill names or violated one-question rule.
 */
export function parseAndValidateReply(
  text,
  { storedSkills = null, start = false, currentState = null, mode = 'answer', command = '' } = {},
) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('Empty tutor reply');
  const parsed = parseJsonObject(text);
  const { error, value } = replySchema.validate(parsed, { abortEarly: false, convert: true });
  if (error) throw new Error('Invalid tutor reply shape');

  const seen = new Set();
  for (const skill of value.skills) {
    const key = skill.name.toLowerCase();
    if (seen.has(key)) throw new Error('Duplicate subskill names');
    seen.add(key);
  }

  let skills = value.skills.map((skill) => ({ name: skill.name, level: skill.level }));
  if (storedSkills && storedSkills.length) {
    if (skills.length !== storedSkills.length) throw new Error('Subskill list changed');
    const canonical = new Map(storedSkills.map((skill) => [skill.name.toLowerCase(), skill.name]));
    skills = skills.map((skill) => {
      const name = canonical.get(skill.name.toLowerCase());
      if (!name) throw new Error('Subskill list changed');
      return { name, level: skill.level };
    });
  }

  const reply = { message: value.message, phase: value.phase, skills, focus: value.focus };

  if (start) {
    if (value.phase === 'complete') throw new Error('Cannot start complete');
    if (countQuestions(value.message) !== 1) throw new Error('Start message must ask one question');
  } else {
    // The one-question rule applies to the phase the server will actually save,
    // not the phase the model asked for (for example, a promised "complete"
    // while subskills are still below target is coerced back to learning).
    const effectivePhase = currentState
      ? applyTutorReply(currentState, reply, { mode, command }).state.phase
      : value.phase;
    if (!messageRespectsOneQuestion(value.message, effectivePhase)) {
      throw new Error('Tutor message must ask one question per turn');
    }
  }

  return reply;
}

function retryCorrection(error) {
  const message = String(error?.message ?? '');
  if (message.includes('Subskill list changed') || message.includes('Duplicate subskill names')) {
    return 'CORRECTION: Copy the subskill names exactly as they appear in <STATE> (same count, order and spelling). Return the complete JSON object.';
  }
  if (message.includes('one question') || message.includes('ask one question')) {
    return 'CORRECTION: Return the complete JSON object with exactly one "?" character in "message" (zero "?" when phase is "complete") and no other question marks.';
  }
  return 'CORRECTION: Return only one valid raw JSON object matching the schema, with no markdown or prose outside it.';
}

/**
 * Call the LLM and validate its tutor JSON. A bad/empty reply is retried once
 * with a short correction hint, then fails with AI_UNAVAILABLE ("Try again"),
 * leaving saved state untouched.
 */
export async function requestTutorReply({
  system,
  prompt,
  userId,
  storedSkills = null,
  start = false,
  currentState = null,
  mode = 'answer',
  command = '',
}) {
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const attemptPrompt = attempt === 0 ? prompt : `${prompt}\n\n${retryCorrection(lastError)}`;
      const out = await providers.llm.generate({
        system,
        prompt: attemptPrompt,
        maxTokens: TUTOR_MAX_TOKENS,
        temperature: 0.4,
        userId,
        interactive: true,
      });
      return parseAndValidateReply(out?.text, {
        storedSkills,
        start,
        currentState,
        mode,
        command,
      });
    } catch (error) {
      lastError = error;
    }
  }
  throw new AppError(502, 'AI_UNAVAILABLE', 'Try again');
}

function serializeState(doc, skills, turns) {
  const compactTurns = (turns ?? []).slice(-TUTOR_RECENT_TURNS).map((turn) => ({
    role: turn.role,
    content: String(turn.content ?? '').slice(0, 1200),
    command: turn.command ?? '',
    phase: turn.phase ?? '',
    createdAt: turn.createdAt,
  }));
  return JSON.stringify({
    v: 1,
    topic: doc.topic,
    level: doc.level,
    language: doc.language,
    phase: doc.phase,
    focus: doc.focus,
    skills: skills.map((skill) => ({
      name: skill.name,
      level: skill.level,
      checks: skill.checks ?? 0,
      unprompted: skill.unprompted ?? 0,
    })),
    diagnosticAnswers: doc.diagnosticAnswers ?? 0,
    finalTestAnswers: doc.finalTestAnswers ?? 0,
    pendingPrompted: Boolean(doc.pendingPrompted),
    turns: compactTurns,
  });
}

export function toSessionResponse(doc, { levelUps = [] } = {}) {
  const skills = (doc.skills ?? []).map((skill) => ({
    name: skill.name,
    level: skill.level,
    checks: skill.checks ?? 0,
    unprompted: skill.unprompted ?? 0,
  }));
  const turns = (doc.turns ?? []).map(plainTurn);
  const lastTutor = [...turns].reverse().find((turn) => turn.role === 'tutor');
  return {
    id: String(doc._id ?? doc.id),
    topic: doc.topic,
    level: doc.level,
    language: doc.language,
    phase: doc.phase,
    skills,
    focus: doc.focus || skills[0]?.name || '',
    currentQuestion: lastTutor?.content ?? '',
    diagnosticAnswers: doc.diagnosticAnswers ?? 0,
    finalTestAnswers: doc.finalTestAnswers ?? 0,
    pendingPrompted: Boolean(doc.pendingPrompted),
    turns,
    overallPercent: overallPercent(skills),
    completed: doc.phase === 'complete',
    levelUps,
    weakAreas: weakAreas(skills, doc.phase),
    state: serializeState(doc, skills, turns),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function summarizeSession(doc) {
  const skills = doc.skills ?? [];
  return {
    id: String(doc._id),
    topic: doc.topic,
    level: doc.level,
    language: doc.language,
    phase: doc.phase,
    focus: doc.focus ?? '',
    skillCount: skills.length,
    overallPercent: overallPercent(skills),
    completed: doc.phase === 'complete',
    updatedAt: doc.updatedAt,
  };
}

export async function listSessions(userId) {
  const docs = await TutorSession.find({ ownerId: userId }).sort({ updatedAt: -1 }).limit(50);
  return docs.map(summarizeSession);
}

export async function getSession(userId, id) {
  assertObjectId(id);
  const doc = await TutorSession.findOne({ _id: id, ownerId: userId });
  if (!doc) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  return doc;
}

export async function deleteSession(userId, id) {
  assertObjectId(id);
  const res = await TutorSession.deleteOne({ _id: id, ownerId: userId });
  if (res.deletedCount === 0) throw new AppError(404, 'NOT_FOUND', 'Not found.');
}

export async function createSession({ userId, topic, level = 'new', language }) {
  await consume(userId, 'tutor');
  const system = buildTutorSystemPrompt({ language });
  const prompt = buildTutorPrompt({
    task: 'start',
    state: {
      topic,
      level,
      language,
      phase: 'diagnostic',
      focus: '',
      skills: [],
      diagnosticAnswers: 0,
      finalTestAnswers: 0,
      pendingPrompted: false,
    },
    recentTurns: [],
  });
  const reply = await requestTutorReply({ system, prompt, userId, start: true });
  const initial = initTutorState(reply);
  const now = new Date();
  const doc = await TutorSession.create({
    ownerId: userId,
    topic,
    level,
    language,
    phase: initial.phase,
    skills: initial.skills,
    focus: initial.focus,
    diagnosticAnswers: 0,
    finalTestAnswers: 0,
    pendingPrompted: false,
    turns: [{ role: 'tutor', content: reply.message, command: '', phase: 'diagnostic', createdAt: now }],
  });
  return toSessionResponse(doc);
}

async function processTurn({ userId, id, mode, answer = '', inputMode = 'typed', command = '' }) {
  const doc = await getSession(userId, id);
  if (doc.phase === 'complete') {
    throw new AppError(422, 'VALIDATION_ERROR', 'This tutor session is complete.');
  }

  await consume(userId, 'tutor');

  const storedSkills = doc.skills.map((skill) => ({ name: skill.name, level: skill.level }));
  const currentState = {
    topic: doc.topic,
    level: doc.level,
    language: doc.language,
    phase: doc.phase,
    focus: doc.focus,
    skills: doc.skills.map((skill) => ({
      name: skill.name,
      level: skill.level,
      checks: skill.checks ?? 0,
      unprompted: skill.unprompted ?? 0,
    })),
    diagnosticAnswers: doc.diagnosticAnswers ?? 0,
    finalTestAnswers: doc.finalTestAnswers ?? 0,
    pendingPrompted: Boolean(doc.pendingPrompted),
  };

  const system = buildTutorSystemPrompt({ language: doc.language });
  const recentTurns = doc.turns.slice(-TUTOR_RECENT_TURNS).map(plainTurn);
  const prompt = buildTutorPrompt({
    task: mode === 'answer' ? 'answer' : 'command',
    state: currentState,
    recentTurns,
    answer,
    inputMode,
    command,
  });

  const reply = await requestTutorReply({
    system,
    prompt,
    userId,
    storedSkills,
    currentState,
    mode,
    command,
  });
  const { state: next, levelUps } = applyTutorReply(currentState, reply, { mode, command });

  const now = new Date();
  const studentTurn =
    mode === 'answer'
      ? { role: 'student', content: answer, command: '', phase: '', createdAt: now }
      : { role: 'student', content: command, command, phase: '', createdAt: now };
  const tutorTurn = {
    role: 'tutor',
    content: reply.message,
    command: '',
    phase: next.phase,
    createdAt: new Date(now.getTime() + 1),
  };
  let turns = [...doc.turns.map(plainTurn), studentTurn, tutorTurn];
  if (turns.length > TUTOR_MAX_STORED_TURNS) turns = turns.slice(-TUTOR_MAX_STORED_TURNS);

  doc.turns = turns;
  doc.phase = next.phase;
  doc.skills = next.skills;
  doc.focus = next.focus;
  doc.diagnosticAnswers = next.diagnosticAnswers;
  doc.finalTestAnswers = next.finalTestAnswers;
  doc.pendingPrompted = next.pendingPrompted;
  await doc.save();

  return toSessionResponse(doc, { levelUps });
}

export function answerSession({ userId, id, answer, inputMode }) {
  return processTurn({ userId, id, mode: 'answer', answer: String(answer ?? '').trim(), inputMode });
}

export function commandSession({ userId, id, command }) {
  return processTurn({ userId, id, mode: 'command', command });
}

export async function resumeSession({ userId, state }) {
  let parsed;
  try {
    parsed = JSON.parse(String(state ?? ''));
  } catch {
    throw new AppError(422, 'VALIDATION_ERROR', 'Invalid saved state.');
  }
  const { error, value } = savedStateSchema.validate(parsed, {
    abortEarly: false,
    convert: true,
    stripUnknown: false,
  });
  if (error) throw new AppError(422, 'VALIDATION_ERROR', 'Invalid saved state.');

  const seen = new Set();
  for (const skill of value.skills) {
    const key = skill.name.toLowerCase();
    if (seen.has(key)) throw new AppError(422, 'VALIDATION_ERROR', 'Invalid saved state.');
    seen.add(key);
  }

  const doc = await TutorSession.create({
    ownerId: userId,
    topic: value.topic,
    level: value.level,
    language: value.language,
    phase: value.phase,
    skills: value.skills,
    focus: resolveFocus(value.focus, value.skills),
    diagnosticAnswers: value.diagnosticAnswers,
    finalTestAnswers: value.finalTestAnswers,
    pendingPrompted: value.pendingPrompted,
    turns: value.turns.map((turn) => ({
      role: turn.role,
      content: turn.content,
      command: turn.command,
      phase: turn.phase,
      createdAt: turn.createdAt,
    })),
  });
  return toSessionResponse(doc);
}
