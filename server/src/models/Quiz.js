import mongoose from 'mongoose';
import { applyBase } from './shared.js';

const lastJobSchema = new mongoose.Schema(
  {
    id: { type: mongoose.Schema.Types.ObjectId },
    added: { type: Number },
  },
  { _id: false, versionKey: false },
);

export function commonSetFields() {
  return {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    subject: { type: String, required: true, trim: true, maxlength: 60 },
    level: { type: String, trim: true, maxlength: 60, default: 'college' },
    language: { type: String, enum: ['en-IN', 'hi-IN', 'bn-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'od-IN', 'pa-IN', 'ta-IN', 'te-IN', 'as-IN', 'ur-IN', 'ne-IN', 'kok-IN', 'ks-IN', 'sd-IN', 'sa-IN', 'sat-IN', 'mni-IN', 'brx-IN', 'mai-IN', 'doi-IN'], required: true },
    sourceType: { type: String, enum: ['manual', 'json', 'text', 'pdf', 'topic'], required: true },
    sourceText: { type: String, default: '', maxlength: 100000 },
    lastJob: { type: lastJobSchema, default: undefined },
    sampleKey: { type: String },
  };
}

const mcqSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, minlength: 1, maxlength: 1000 },
    options: {
      type: [{ type: String, minlength: 1, maxlength: 500 }],
      validate: [(v) => Array.isArray(v) && v.length === 4, 'options must have 4 items'],
    },
    correctIndex: { type: Number, required: true, min: 0, max: 3 },
    explanation: { type: String, default: '', maxlength: 1000 },
  },
  { versionKey: false, toJSON: {}, toObject: {} },
);
applyBase(mcqSchema);

const quizSchema = new mongoose.Schema(
  {
    ...commonSetFields(),
    questions: { type: [mcqSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

applyBase(quizSchema);

quizSchema.index({ ownerId: 1, updatedAt: -1 });
quizSchema.index(
  { ownerId: 1, sampleKey: 1 },
  { unique: true, partialFilterExpression: { sampleKey: { $type: 'string' } } },
);

export const Quiz = mongoose.model('Quiz', quizSchema);
