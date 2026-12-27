import mongoose from 'mongoose';
import { applyBase } from './shared.js';

const mistakeSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    quizId: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz', required: true },
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    questionHash: { type: String, required: true },
    question: { type: String, required: true },
    options: { type: [String], default: [] },
    correctIndex: { type: Number, required: true },
    selectedIndex: { type: Number, default: null },
    wrongCount: { type: Number, default: 0 },
    mastered: { type: Boolean, default: false },
    lastWrongAt: { type: Date, default: Date.now },
    reviewStage: { type: Number, default: 0, min: 0, max: 3 },
    nextReviewAt: { type: Date, default: null },
    lastReviewedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

applyBase(mistakeSchema);
mistakeSchema.index({ userId: 1, questionHash: 1 }, { unique: true });
mistakeSchema.index({ userId: 1, mastered: 1, lastWrongAt: -1 });

export const Mistake = mongoose.model('Mistake', mistakeSchema);
