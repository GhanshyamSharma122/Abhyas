import * as generationService from '../services/generation.service.js';
import { respond } from '../utils/respond.js';

export async function getGenerationJob(req, res) {
  return respond(res, await generationService.getGenerationJob(req.user._id, req.params.id));
}
