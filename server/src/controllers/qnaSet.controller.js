import * as qnaSetService from '../services/qnaSet.service.js';
import { AppError } from '../utils/AppError.js';
import { respond, respondList } from '../utils/respond.js';

export async function list(req, res) {
  const { data, meta } = await qnaSetService.listSets(req.user._id, req.valid.query);
  return respondList(res, data, meta);
}

export async function create(req, res) {
  if (req.is('multipart/form-data')) {
    if (!req.file) throw new AppError(422, 'VALIDATION_ERROR', 'file is required', [{ field: 'file', message: 'file is required' }]);
    const out = await qnaSetService.createSetFromPdf(req.user._id, req.valid.body, req.file);
    return respond(res, { jobId: out.jobId }, 202);
  }
  const out = await qnaSetService.createSet(req.user._id, req.valid.body);
  if (out.status === 201) return respond(res, out.set, 201);
  return respond(res, { jobId: out.jobId }, 202);
}

export async function get(req, res) {
  return respond(res, await qnaSetService.getSet(req.user._id, req.params.id));
}

export async function patch(req, res) {
  return respond(res, await qnaSetService.patchSet(req.user._id, req.params.id, req.valid.body));
}

export async function remove(req, res) {
  await qnaSetService.deleteSet(req.user._id, req.params.id);
  return res.status(204).end();
}

export async function addQuestions(req, res) {
  const out = await qnaSetService.addQuestions(req.user._id, req.params.id, req.valid.body);
  if (out.status === 201) return respond(res, out.set, 201);
  return respond(res, { jobId: out.jobId }, 202);
}

export async function attempts(req, res) {
  return respond(res, await qnaSetService.listSetAttempts(req.user._id, req.params.id));
}

export async function submitAttempt(req, res) {
  const out = await qnaSetService.submitQnaAttempt(req.user._id, req.user, req.params.id, req.valid.body);
  return respond(res, out.result, out.status);
}

export async function followUp(req, res) {
  return respond(res, await qnaSetService.followUp(req.user._id, req.params.id, req.valid.body));
}

export async function followUpGrade(req, res) {
  const out = await qnaSetService.followUpGrade(req.user._id, req.user, req.params.id, req.valid.body);
  return respond(res, out);
}
