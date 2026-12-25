import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Quiz } from '../models/Quiz.js';
import { QnASet } from '../models/QnASet.js';
import { mcqSchema, qaSchema, validateItem } from '../middlewares/validate.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SAMPLE_PATH = path.resolve(__dirname, '../../fixtures/sample-sets.json');

export const SAMPLES = JSON.parse(fs.readFileSync(SAMPLE_PATH, 'utf8'));

// Validate every fixture item at startup; exit if one fails (§25.3).
export function validateSamples() {
  const errors = [];
  SAMPLES.forEach((item, index) => {
    const { kind, sampleKey, questions, ...meta } = item;
    if (kind !== 'quiz' && kind !== 'qna') errors.push(`sample ${index}: unknown kind`);
    if (typeof sampleKey !== 'string' || !sampleKey) errors.push(`sample ${index}: missing sampleKey`);
    for (const key of ['title', 'subject', 'language']) {
      if (!meta[key]) errors.push(`sample ${index}: missing ${key}`);
    }
    if (!Array.isArray(questions) || questions.length === 0) errors.push(`sample ${index}: no questions`);
    const schema = kind === 'quiz' ? mcqSchema : qaSchema;
    (questions ?? []).forEach((q, qi) => {
      const { error } = validateItem(schema, q);
      if (error) errors.push(`sample ${index} (${sampleKey}) question ${qi + 1}: ${error.details[0].message}`);
    });
  });
  if (errors.length) return errors;
  return [];
}

export async function loadSamples(ownerId) {
  let created = 0;
  for (const { kind, ...data } of SAMPLES) {
    const Model = kind === 'quiz' ? Quiz : QnASet;
    try {
      await Model.create({ ...data, ownerId, sourceType: 'manual', sourceText: '' });
      created += 1;
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
  }
  return { created };
}
