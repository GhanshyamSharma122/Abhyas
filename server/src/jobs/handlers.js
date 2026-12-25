import fs from 'node:fs';
import path from 'node:path';
import { Job } from '../models/Job.js';
import { TMP_DIR } from '../middlewares/upload.js';
import { providers } from '../providers/index.js';
import { processGeneration } from '../services/generation.service.js';
import { AppError } from '../utils/AppError.js';

export function tempPath(tempFile) {
  return path.join(TMP_DIR, path.basename(String(tempFile)));
}

async function removeTemp(tempFile) {
  if (!tempFile) return;
  await fs.promises.rm(tempPath(tempFile), { force: true }).catch(() => {});
}

async function handleGeneration(job) {
  try {
    await processGeneration(job);
  } finally {
    await removeTemp(job.payload?.tempFile);
  }
}

async function handleOcr(job) {
  const p = job.payload ?? {};
  try {
    if (!p.tempFile) throw new AppError(422, 'UNSUPPORTED_FILE', 'No image was uploaded.');
    const filePath = tempPath(p.tempFile);
    const result = await providers.ocr.parse({
      filePath,
      contentType: 'handwritten',
      language: p.language,
      userId: job.userId,
    });
    const text = String(result?.text ?? '').trim();
    if (!text) throw new AppError(422, 'NO_TEXT_FOUND', 'No text was found in this image.');
    await Job.updateOne(
      { _id: job._id },
      { $set: { status: 'done', progress: 100, result: { text } }, $unset: { error: '' } },
    );
  } finally {
    await removeTemp(p.tempFile);
  }
}

export const handlers = {
  generate_quiz: handleGeneration,
  generate_qna: handleGeneration,
  ocr: handleOcr,
};
