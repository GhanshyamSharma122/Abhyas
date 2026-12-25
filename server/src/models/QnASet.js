import mongoose from 'mongoose';
import { applyBase } from './shared.js';
import { commonSetFields } from './Quiz.js';

const keyPointSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, minlength: 1, maxlength: 500 },
    weight: { type: Number, min: 1, max: 3, default: 1 },
  },
  { versionKey: false },
);
applyBase(keyPointSchema);

const qaSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, minlength: 1, maxlength: 1000 },
    answer: { type: String, required: true, minlength: 1, maxlength: 4000 },
    keywords: { type: [String], default: [] },
    keyPoints: { type: [keyPointSchema], default: [] },
  },
  { versionKey: false },
);
applyBase(qaSchema);

const qnaSetSchema = new mongoose.Schema(
  {
    ...commonSetFields(),
    questions: { type: [qaSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

applyBase(qnaSetSchema);

qnaSetSchema.index({ ownerId: 1, updatedAt: -1 });
qnaSetSchema.index(
  { ownerId: 1, sampleKey: 1 },
  { unique: true, partialFilterExpression: { sampleKey: { $type: 'string' } } },
);

export const QnASet = mongoose.model('QnASet', qnaSetSchema);
