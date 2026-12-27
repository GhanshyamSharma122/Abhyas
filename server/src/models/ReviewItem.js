import mongoose from 'mongoose';
import { applyBase } from './shared.js';

const reviewItemSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sourceHash: { type: String, required: true },
    kind: { type: String, enum: ['missed_point'], default: 'missed_point' },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    prompt: { type: String, default: '', trim: true, maxlength: 500 },
    sourceLabel: { type: String, default: '', trim: true, maxlength: 160 },
    language: { type: String, default: 'en-IN' },
    reviewStage: { type: Number, default: 0, min: 0, max: 3 },
    nextReviewAt: { type: Date, default: () => new Date(Date.now() + 24 * 60 * 60 * 1000) },
    lastReviewedAt: { type: Date, default: null },
    mastered: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false },
);

applyBase(reviewItemSchema);
reviewItemSchema.index({ userId: 1, sourceHash: 1 }, { unique: true });
reviewItemSchema.index({ userId: 1, mastered: 1, nextReviewAt: 1 });

export const ReviewItem = mongoose.model('ReviewItem', reviewItemSchema);
