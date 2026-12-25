import mongoose from 'mongoose';
import { applyBase } from './shared.js';

const qnaAttemptSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    setId: { type: mongoose.Schema.Types.ObjectId, ref: 'QnASet', required: true },
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    question: { type: String, required: true },
    userAnswer: { type: String, default: '' },
    inputMode: { type: String, enum: ['typed', 'voice', 'photo'], required: true },
    gradingMode: { type: String, enum: ['lenient', 'balanced', 'strict'], required: true },
    score: { type: Number, min: 0, max: 10, default: null },
    covered: { type: [String], default: [] },
    missing: { type: [String], default: [] },
    probabilities: {
      points: { type: [Number], default: [] },
      contradiction: { type: Number },
    },
    feedback: { type: String, default: '' },
  },
  { timestamps: true, versionKey: false },
);

applyBase(qnaAttemptSchema);
qnaAttemptSchema.index({ userId: 1, setId: 1, createdAt: -1 });

export const QnAAttempt = mongoose.model('QnAAttempt', qnaAttemptSchema);
