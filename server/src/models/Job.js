import mongoose from 'mongoose';
import { applyBase } from './shared.js';

const jobErrorSchema = new mongoose.Schema(
  {
    code: { type: String },
    message: { type: String },
  },
  { _id: false, versionKey: false },
);

const jobSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['generate_quiz', 'generate_qna', 'ocr'], required: true },
    status: { type: String, enum: ['queued', 'running', 'done', 'failed'], default: 'queued' },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    result: { type: mongoose.Schema.Types.Mixed, default: null },
    error: { type: jobErrorSchema, default: undefined },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);

applyBase(jobSchema);
jobSchema.index({ status: 1, type: 1, createdAt: 1 });
jobSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Job = mongoose.model('Job', jobSchema);
