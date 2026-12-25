import { env } from '../config/env.js';
import { UsageLog } from '../models/UsageLog.js';
import { AppError } from '../utils/AppError.js';

const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: env.APP_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function dayString(date = new Date()) {
  const parts = dayFormatter.formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

// One unit per generation job, graded answer, transcription, OCR job or uncached speech.
export async function consume(userId, task) {
  const day = dayString();
  const used = await UsageLog.countDocuments({ userId, day, counted: true });
  if (used >= env.USER_DAILY_AI_LIMIT) {
    throw new AppError(429, 'DAILY_LIMIT', 'Daily AI limit reached. Please try again tomorrow.');
  }
  await UsageLog.create({ userId, day, provider: 'app', task, units: 1, estimatedCost: 0, counted: true });
}

// Provider log entry: never counts toward the daily limit.
export async function logUsage({ userId, provider, task, units = 1, estimatedCost = 0 }) {
  if (!userId) return;
  await UsageLog.create({ userId, day: dayString(), provider, task, units, estimatedCost, counted: false });
}
