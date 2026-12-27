import * as tutorService from '../services/tutor.service.js';
import { respond } from '../utils/respond.js';

export async function list(req, res) {
  return respond(res, await tutorService.listSessions(req.user._id));
}

export async function create(req, res) {
  const { topic, level, language } = req.valid.body;
  return respond(
    res,
    await tutorService.createSession({
      userId: req.user._id,
      topic,
      level,
      language,
    }),
    201,
  );
}

export async function get(req, res) {
  return respond(res, tutorService.toSessionResponse(await tutorService.getSession(req.user._id, req.params.id)));
}

export async function remove(req, res) {
  await tutorService.deleteSession(req.user._id, req.params.id);
  return res.status(204).send();
}

export async function answer(req, res) {
  const { answer: text, inputMode } = req.valid.body;
  return respond(
    res,
    await tutorService.answerSession({
      userId: req.user._id,
      id: req.params.id,
      answer: text,
      inputMode,
    }),
  );
}

export async function command(req, res) {
  return respond(
    res,
    await tutorService.commandSession({
      userId: req.user._id,
      id: req.params.id,
      command: req.valid.body.command,
    }),
  );
}

export async function resume(req, res) {
  return respond(
    res,
    await tutorService.resumeSession({
      userId: req.user._id,
      state: req.valid.body.state,
    }),
    201,
  );
}
