import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileTypeFromBuffer } from 'file-type';
import { Job } from '../models/Job.js';
import { providers } from '../providers/index.js';
import { consume } from './usage.service.js';
import { TMP_DIR, ensureDataDirs } from '../middlewares/upload.js';
import { AppError } from '../utils/AppError.js';

const JOB_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function transcribe({ userId, buffer, filename, language }) {
  if (!buffer || buffer.length === 0) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Audio file is required.', [{ field: 'audio', message: 'Audio file is required.' }]);
  }
  const type = await fileTypeFromBuffer(buffer);
  const isWav = type && (type.ext === 'wav' || String(type.mime).includes('wav'));
  if (!isWav) {
    throw new AppError(415, 'UNSUPPORTED_FILE', 'Unsupported file type. Upload a WAV audio file.');
  }
  await consume(userId, 'stt');
  const out = await providers.stt.transcribe({
    file: { buffer, filename: filename || 'audio.wav' },
    language,
    userId,
  });
  return { text: String(out?.text ?? '') };
}

export async function getOcrJob(userId, id) {
  if (typeof id !== 'string' || !/^[0-9a-fA-F]{24}$/.test(id)) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  const job = await Job.findOne({ _id: id, userId, type: 'ocr' });
  if (!job) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  return {
    id: String(job._id),
    status: job.status,
    progress: job.progress,
    result: job.status === 'done' ? job.result ?? null : null,
    error: job.error ? { code: job.error.code, message: job.error.message } : null,
  };
}

export async function startOcrJob({ userId, buffer, filename, language }) {
  if (!buffer || buffer.length === 0) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Image file is required.', [{ field: 'image', message: 'Image file is required.' }]);
  }
  const type = await fileTypeFromBuffer(buffer);
  const ok = type && ((type.mime === 'image/jpeg' && type.ext === 'jpg') || (type.mime === 'image/png' && type.ext === 'png'));
  if (!ok) {
    throw new AppError(415, 'UNSUPPORTED_FILE', 'Unsupported file type. Upload a JPEG or PNG image.');
  }
  await consume(userId, 'ocr');
  ensureDataDirs();
  const tempFile = `${randomUUID()}.${type.ext}`;
  const filePath = path.join(TMP_DIR, tempFile);
  await fs.promises.writeFile(filePath, buffer);
  try {
    const job = await Job.create({
      userId,
      type: 'ocr',
      payload: { language, tempFile },
      expiresAt: new Date(Date.now() + JOB_TTL_MS),
    });
    return { jobId: String(job._id) };
  } catch (err) {
    await fs.promises.rm(filePath, { force: true }).catch(() => {});
    throw err;
  }
}
