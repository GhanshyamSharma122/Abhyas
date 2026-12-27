import { Quiz } from '../models/Quiz.js';
import { QnASet } from '../models/QnASet.js';
import { QuizAttempt } from '../models/QuizAttempt.js';
import { QnAAttempt } from '../models/QnAAttempt.js';
import { Mistake } from '../models/Mistake.js';
import { ReviewItem } from '../models/ReviewItem.js';
import { LearningPath } from '../models/LearningPath.js';
import { dayString } from './usage.service.js';

function round1(n) {
  return Math.round(n * 10) / 10;
}

function addDays(dayStr, delta) {
  const [y, m, d] = dayStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  const pad = (n) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function computeStreak(daySet, today = dayString()) {
  let cursor = daySet.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (daySet.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export async function getStats(userId) {
  const [quizCount, qnaSetCount, openMistakes, quizAttempts, qnaAttempts, quizzes, sets, reviewedMistakes, reviewedPoints, paths] = await Promise.all([
    Quiz.countDocuments({ ownerId: userId }),
    QnASet.countDocuments({ ownerId: userId }),
    Mistake.countDocuments({ userId, mastered: false }),
    QuizAttempt.find({ userId }).sort({ createdAt: -1 }),
    QnAAttempt.find({ userId }).sort({ createdAt: -1 }),
    Quiz.find({ ownerId: userId }, { title: 1, subject: 1 }),
    QnASet.find({ ownerId: userId }, { title: 1, subject: 1 }),
    Mistake.find({ userId, lastReviewedAt: { $ne: null } }, { lastReviewedAt: 1 }),
    ReviewItem.find({ userId, lastReviewedAt: { $ne: null } }, { lastReviewedAt: 1 }),
    LearningPath.find({ ownerId: userId }, { 'steps.completedAt': 1 }),
  ]);

  const quizById = new Map(quizzes.map((q) => [String(q._id), q]));
  const setById = new Map(sets.map((s) => [String(s._id), s]));

  const daySet = new Set();
  for (const a of [...quizAttempts, ...qnaAttempts]) daySet.add(dayString(a.createdAt));
  for (const m of reviewedMistakes) if (m.lastReviewedAt) daySet.add(dayString(m.lastReviewedAt));
  for (const p of reviewedPoints) if (p.lastReviewedAt) daySet.add(dayString(p.lastReviewedAt));
  for (const path of paths) {
    for (const s of path.steps ?? []) {
      if (s.completedAt) daySet.add(dayString(s.completedAt));
    }
  }
  const streakDays = computeStreak(daySet);

  const quizPercents = quizAttempts.filter((a) => a.total > 0).map((a) => (a.score / a.total) * 100);
  const avgQuizPercent = quizPercents.length
    ? round1(quizPercents.reduce((s, v) => s + v, 0) / quizPercents.length)
    : null;

  const qnaScores = qnaAttempts.filter((a) => a.score !== null && a.score !== undefined).map((a) => a.score);
  const avgQnaScore = qnaScores.length ? round1(qnaScores.reduce((s, v) => s + v, 0) / qnaScores.length) : null;

  const recent = [
    ...quizAttempts.map((a) => ({
      type: 'quiz',
      title: quizById.get(String(a.quizId))?.title ?? '',
      scoreLabel: `${a.score}/${a.total}`,
      createdAt: a.createdAt,
    })),
    ...qnaAttempts.map((a) => ({
      type: 'qna',
      title: setById.get(String(a.setId))?.title ?? '',
      scoreLabel: a.score === null || a.score === undefined ? '— / 10' : `${a.score} / 10`,
      createdAt: a.createdAt,
    })),
  ]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  const subjectStats = new Map();
  const addSubject = (subject, percent) => {
    if (!subject) return;
    if (!subjectStats.has(subject)) subjectStats.set(subject, { sum: 0, n: 0 });
    const s = subjectStats.get(subject);
    s.sum += percent;
    s.n += 1;
  };
  for (const a of quizAttempts) {
    if (a.total <= 0) continue;
    addSubject(quizById.get(String(a.quizId))?.subject, (a.score / a.total) * 100);
  }
  for (const a of qnaAttempts) {
    if (a.score === null || a.score === undefined) continue;
    addSubject(setById.get(String(a.setId))?.subject, a.score * 10);
  }
  const weakSubjects = [...subjectStats.entries()]
    .map(([subject, s]) => ({ subject, mean: s.sum / s.n, n: s.n }))
    .filter((s) => s.n >= 3 && s.mean < 60)
    .map((s) => ({ subject: s.subject, percent: round1(s.mean) }))
    .sort((a, b) => a.percent - b.percent)
    .slice(0, 3);

  return { quizCount, qnaSetCount, openMistakes, streakDays, avgQuizPercent, avgQnaScore, recent, weakSubjects };
}
