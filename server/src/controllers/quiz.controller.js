import * as quizService from '../services/quiz.service.js';
import { AppError } from '../utils/AppError.js';
import { respond, respondList } from '../utils/respond.js';

export async function list(req, res) {
  const { data, meta } = await quizService.listSets('quiz', req.user._id, req.valid.query);
  return respondList(res, data, meta);
}

export async function create(req, res) {
  if (req.is('multipart/form-data')) {
    if (!req.file) throw new AppError(422, 'VALIDATION_ERROR', 'file is required', [{ field: 'file', message: 'file is required' }]);
    const out = await quizService.createSetFromPdf('quiz', req.user._id, req.valid.body, req.file);
    return respond(res, { jobId: out.jobId }, 202);
  }
  const out = await quizService.createSet('quiz', req.user._id, req.valid.body);
  if (out.status === 201) return respond(res, out.set, 201);
  return respond(res, { jobId: out.jobId }, 202);
}

export async function get(req, res) {
  return respond(res, await quizService.getSet('quiz', req.user._id, req.params.id));
}

export async function patch(req, res) {
  return respond(res, await quizService.patchSet('quiz', req.user._id, req.params.id, req.valid.body));
}

export async function remove(req, res) {
  await quizService.deleteSet('quiz', req.user._id, req.params.id);
  return res.status(204).end();
}

export async function addQuestions(req, res) {
  const out = await quizService.addQuestions('quiz', req.user._id, req.params.id, req.valid.body);
  if (out.status === 201) return respond(res, out.set, 201);
  return respond(res, { jobId: out.jobId }, 202);
}

export async function attempts(req, res) {
  return respond(res, await quizService.listSetAttempts('quiz', req.user._id, req.params.id));
}

export async function submitAttempt(req, res) {
  return respond(res, await quizService.submitQuizAttempt(req.user._id, req.params.id, req.valid.body), 201);
}
