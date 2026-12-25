import * as mistakeService from '../services/mistake.service.js';
import { respond } from '../utils/respond.js';

export async function list(req, res) {
  return respond(res, await mistakeService.listMistakes(req.user._id));
}

export async function patch(req, res) {
  return respond(res, await mistakeService.patchMistake(req.user._id, req.params.id, req.valid.body));
}

export async function remove(req, res) {
  await mistakeService.deleteMistake(req.user._id, req.params.id);
  return res.status(204).end();
}
