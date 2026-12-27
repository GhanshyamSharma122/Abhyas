import mongoose from 'mongoose';
import { applyBase } from './shared.js';

const LANGS = [
  'en-IN', 'hi-IN', 'bn-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'od-IN', 'pa-IN', 'ta-IN', 'te-IN',
  'as-IN', 'ur-IN', 'ne-IN', 'kok-IN', 'ks-IN', 'sd-IN', 'sa-IN', 'sat-IN', 'mni-IN', 'brx-IN', 'mai-IN', 'doi-IN',
];

const skillSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    level: { type: Number, min: 0, max: 5, default: 0 },
    checks: { type: Number, min: 0, default: 0 },
    unprompted: { type: Number, min: 0, default: 0 },
  },
  { _id: false },
);

const turnSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['tutor', 'student'], required: true },
    content: { type: String, required: true, maxlength: 5000 },
    command: { type: String, default: '' },
    phase: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const tutorSessionSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    topic: { type: String, required: true, trim: true, minlength: 2, maxlength: 200 },
    level: { type: String, enum: ['new', 'some', 'advanced'], default: 'new' },
    language: { type: String, enum: LANGS, required: true },
    phase: { type: String, enum: ['diagnostic', 'learning', 'final_test', 'complete'], default: 'diagnostic' },
    skills: { type: [skillSchema], default: [] },
    focus: { type: String, default: '', trim: true, maxlength: 120 },
    turns: { type: [turnSchema], default: [] },
    diagnosticAnswers: { type: Number, min: 0, default: 0 },
    finalTestAnswers: { type: Number, min: 0, default: 0 },
    pendingPrompted: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false },
);

applyBase(tutorSessionSchema);
tutorSessionSchema.index({ ownerId: 1, updatedAt: -1 });

export const TutorSession = mongoose.model('TutorSession', tutorSessionSchema);
