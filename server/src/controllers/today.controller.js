import * as todayService from '../services/today.service.js';
import { respond } from '../utils/respond.js';

export async function getToday(req, res) {
  return respond(res, await todayService.getTodaySummary(req.user._id));
}

export async function review(req, res) {
  const { id, kind, remembered } = req.valid.body;
  return respond(res, await todayService.reviewTodayItem({ userId: req.user._id, id, kind, remembered }));
}
