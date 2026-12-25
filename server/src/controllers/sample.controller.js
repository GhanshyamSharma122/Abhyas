import * as sampleService from '../services/sample.service.js';
import { respond } from '../utils/respond.js';

export async function load(req, res) {
  return respond(res, await sampleService.loadSamples(req.user._id));
}
