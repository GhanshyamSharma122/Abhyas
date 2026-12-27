import * as learningPathService from '../services/learningPath.service.js';
import { AppError } from '../utils/AppError.js';
import { respond } from '../utils/respond.js';

function parseStepIndex(raw) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 10) {
    throw new AppError(404, 'NOT_FOUND', 'Step not found.');
  }
  return n;
}

export async function list(req, res) {
  return respond(res, await learningPathService.listPaths(req.user._id));
}

export async function create(req, res) {
  const { topic, level, language } = req.valid.body;
  const doc = await learningPathService.createPath({
    userId: req.user._id,
    topic,
    level,
    language,
  });
  return respond(res, doc, 201);
}

export async function get(req, res) {
  return respond(res, await learningPathService.getPath(req.user._id, req.params.id));
}

export async function remove(req, res) {
  await learningPathService.deletePath(req.user._id, req.params.id);
  return res.status(204).send();
}

export async function openStep(req, res) {
  const stepIndex = parseStepIndex(req.params.index);
  return respond(
    res,
    await learningPathService.openStep({
      userId: req.user._id,
      id: req.params.id,
      stepIndex,
    }),
  );
}

export async function submitQuiz(req, res) {
  const stepIndex = parseStepIndex(req.params.index);
  return respond(
    res,
    await learningPathService.submitStepQuiz({
      userId: req.user._id,
      id: req.params.id,
      stepIndex,
      answers: req.valid.body.answers,
    }),
  );
}

export async function submitExplain(req, res) {
  const stepIndex = parseStepIndex(req.params.index);
  return respond(
    res,
    await learningPathService.submitStepExplain({
      userId: req.user._id,
      user: req.user,
      id: req.params.id,
      stepIndex,
      userAnswer: req.valid.body.userAnswer,
      inputMode: req.valid.body.inputMode,
    }),
  );
}
