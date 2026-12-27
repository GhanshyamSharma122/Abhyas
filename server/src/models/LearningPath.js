import mongoose from 'mongoose';
import { applyBase } from './shared.js';

const LANGS = [
  'en-IN', 'hi-IN', 'bn-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'od-IN', 'pa-IN', 'ta-IN', 'te-IN',
  'as-IN', 'ur-IN', 'ne-IN', 'kok-IN', 'ks-IN', 'sd-IN', 'sa-IN', 'sat-IN', 'mni-IN', 'brx-IN', 'mai-IN', 'doi-IN',
];

const pathMcqSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 500 },
    spokenText: { type: String, default: '', trim: true, maxlength: 300 },
    options: { type: [String], default: [] },
    correctIndex: { type: Number, min: 0, max: 3, default: 0 },
    explanation: { type: String, default: '', maxlength: 500 },
  },
  { _id: true },
);

const pathKeyPointSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 500 },
    weight: { type: Number, min: 1, max: 3, default: 1 },
  },
  { _id: true },
);

const stepSchema = new mongoose.Schema(
  {
    index: { type: Number, required: true, min: 0 },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    goal: { type: String, default: '', trim: true, maxlength: 300 },
    mode: { type: String, enum: ['standard', 'listen_tap'], default: 'standard' },
    generated: { type: Boolean, default: false },
    lesson: { type: String, default: '', maxlength: 3000 },
    example: { type: String, default: '', maxlength: 1000 },
    mcqs: { type: [pathMcqSchema], default: [] },
    explainPrompt: { type: String, default: '', maxlength: 500 },
    benchmarkAnswer: { type: String, default: '', maxlength: 2000 },
    keyPoints: { type: [pathKeyPointSchema], default: [] },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    lastQuizScore: { type: Number, min: 0, max: 3, default: null },
    lastScore: { type: Number, min: 0, max: 10, default: null },
    lastCovered: { type: [String], default: [] },
    lastMissed: { type: [String], default: [] },
    lastFeedback: { type: String, default: '' },
  },
  { _id: true },
);

const learningPathSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    topic: { type: String, required: true, trim: true, minlength: 2, maxlength: 200 },
    level: { type: String, enum: ['new', 'some', 'advanced'], default: 'new' },
    language: { type: String, enum: LANGS, required: true },
    mode: { type: String, enum: ['standard', 'listen_tap'], default: 'standard' },
    fastChanging: { type: Boolean, default: false },
    steps: { type: [stepSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

applyBase(learningPathSchema);
learningPathSchema.index({ ownerId: 1, updatedAt: -1 });

export const LearningPath = mongoose.model('LearningPath', learningPathSchema);
