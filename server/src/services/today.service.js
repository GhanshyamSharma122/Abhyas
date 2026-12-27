import mongoose from 'mongoose';
import { Mistake } from '../models/Mistake.js';
import { ReviewItem } from '../models/ReviewItem.js';
import { LearningPath } from '../models/LearningPath.js';
import { getStats } from './stats.service.js';
import { sha256 } from '../utils/hash.js';
import { normalize } from '../utils/sentences.js';
import { AppError } from '../utils/AppError.js';

export const REVIEW_INTERVALS_DAYS = [1, 3, 7];
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Pure spaced-review progression:
 * - On miss / remembered=false: reset to stage 0, due in 1 day.
 * - On remembered=true:
 *   stage 0 -> stage 1, due in 3 days
 *   stage 1 -> stage 2, due in 7 days
 *   stage 2+ -> mastered = true, nextReviewAt = null
 */
export function nextReviewSchedule(currentStage, remembered, now = new Date()) {
  const base = now instanceof Date ? now : new Date(now);
  if (!remembered) {
    return {
      reviewStage: 0,
      mastered: false,
      nextReviewAt: new Date(base.getTime() + REVIEW_INTERVALS_DAYS[0] * DAY_MS),
      intervalDays: REVIEW_INTERVALS_DAYS[0],
    };
  }
  const nextStage = Math.max(0, Number(currentStage) || 0) + 1;
  if (nextStage >= REVIEW_INTERVALS_DAYS.length) {
    return {
      reviewStage: REVIEW_INTERVALS_DAYS.length,
      mastered: true,
      nextReviewAt: null,
      intervalDays: null,
    };
  }
  const days = REVIEW_INTERVALS_DAYS[nextStage];
  return {
    reviewStage: nextStage,
    mastered: false,
    nextReviewAt: new Date(base.getTime() + days * DAY_MS),
    intervalDays: days,
  };
}

export async function recordMissedPoints({ userId, points, prompt = '', sourceLabel = '', language = 'en-IN' }) {
  if (!Array.isArray(points) || points.length === 0) return;
  const dueAt = new Date(Date.now() + REVIEW_INTERVALS_DAYS[0] * DAY_MS);
  for (const raw of points) {
    const text = String(raw ?? '').trim().slice(0, 500);
    if (!text) continue;
    const sourceHash = sha256(normalize(text).toLowerCase());
    await ReviewItem.findOneAndUpdate(
      { userId, sourceHash },
      {
        $set: {
          kind: 'missed_point',
          text,
          prompt: String(prompt ?? '').trim().slice(0, 500),
          sourceLabel: String(sourceLabel ?? '').trim().slice(0, 160),
          language,
          reviewStage: 0,
          nextReviewAt: dueAt,
          mastered: false,
        },
      },
      { upsert: true, returnDocument: 'after' },
    );
  }
}

export async function getTodaySummary(userId) {
  const now = new Date();
  const [stats, dueMistakes, duePoints, latestPath] = await Promise.all([
    getStats(userId),
    Mistake.find({
      userId,
      mastered: false,
      $or: [{ nextReviewAt: null }, { nextReviewAt: { $lte: now } }],
    })
      .sort({ nextReviewAt: 1, lastWrongAt: -1 })
      .limit(3),
    ReviewItem.find({
      userId,
      mastered: false,
      nextReviewAt: { $lte: now },
    })
      .sort({ nextReviewAt: 1 })
      .limit(3),
    LearningPath.findOne({ ownerId: userId, 'steps.completed': false }).sort({ updatedAt: -1 }),
  ]);

  const combined = [
    ...dueMistakes.map((m) => ({
      id: String(m._id),
      kind: 'mistake',
      title: m.question,
      detail: m.options?.[m.correctIndex] ?? '',
      reviewStage: m.reviewStage ?? 0,
      dueAt: m.nextReviewAt ?? m.lastWrongAt,
    })),
    ...duePoints.map((p) => ({
      id: String(p._id),
      kind: 'missed_point',
      title: p.text,
      detail: p.prompt || p.sourceLabel || '',
      language: p.language || 'en-IN',
      reviewStage: p.reviewStage ?? 0,
      dueAt: p.nextReviewAt,
    })),
  ]
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
    .slice(0, 3);

  let nextPathStep = null;
  if (latestPath) {
    const next = latestPath.steps.find((s) => !s.completed);
    if (next) {
      nextPathStep = {
        pathId: String(latestPath._id),
        topic: latestPath.topic,
        language: latestPath.language,
        stepIndex: next.index,
        stepTitle: next.title,
        stepGoal: next.goal || '',
      };
    }
  }

  return {
    streakDays: stats.streakDays,
    dueItems: combined,
    nextPathStep,
  };
}

export async function reviewTodayItem({ userId, id, kind, remembered }) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(404, 'NOT_FOUND', 'Not found.');
  }
  const now = new Date();
  const Model = kind === 'mistake' ? Mistake : ReviewItem;
  const doc = await Model.findOne({ _id: id, userId });
  if (!doc) throw new AppError(404, 'NOT_FOUND', 'Not found.');

  const schedule = nextReviewSchedule(doc.reviewStage ?? 0, remembered, now);
  doc.reviewStage = schedule.reviewStage;
  doc.mastered = schedule.mastered;
  doc.nextReviewAt = schedule.nextReviewAt;
  doc.lastReviewedAt = now;
  await doc.save();

  return {
    id: String(doc._id),
    kind,
    mastered: schedule.mastered,
    reviewStage: schedule.reviewStage,
    intervalDays: schedule.intervalDays,
    nextReviewAt: schedule.nextReviewAt,
  };
}
