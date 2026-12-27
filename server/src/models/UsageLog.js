import mongoose from 'mongoose';
import { applyBase } from './shared.js';

const usageLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    day: { type: String, required: true },
    provider: { type: String, required: true },
    task: { type: String, enum: ['llm', 'decision', 'stt', 'ocr', 'tts', 'translate', 'generate', 'grade', 'tutor'], required: true },
    units: { type: Number, default: 0 },
    estimatedCost: { type: Number, default: 0 },
    counted: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false },
);

applyBase(usageLogSchema);
usageLogSchema.index({ userId: 1, day: 1 });

export const UsageLog = mongoose.model('UsageLog', usageLogSchema);
