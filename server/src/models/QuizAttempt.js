import mongoose from 'mongoose';
import { applyBase } from './shared.js';

const quizAttemptSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    quizId: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz', required: true },
    answers: [
      {
        questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
        selectedIndex: { type: Number, default: null },
        isCorrect: { type: Boolean, default: false },
      },
    ],
    score: { type: Number, required: true },
    total: { type: Number, required: true },
  },
  { timestamps: true, versionKey: false },
);

applyBase(quizAttemptSchema);
quizAttemptSchema.index({ userId: 1, quizId: 1, createdAt: -1 });

export const QuizAttempt = mongoose.model('QuizAttempt', quizAttemptSchema);
