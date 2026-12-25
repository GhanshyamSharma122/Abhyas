import * as statsService from '../services/stats.service.js';
import { respond } from '../utils/respond.js';

export async function get(req, res) {
  return respond(res, await statsService.getStats(req.user._id));
}
