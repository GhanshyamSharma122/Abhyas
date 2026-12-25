import fs from 'node:fs';
import path from 'node:path';
import { Job } from '../models/Job.js';
import { MAX_JOB_ATTEMPTS } from '../config/constants.js';
import { TMP_DIR, ensureDataDirs } from '../middlewares/upload.js';
import { handlers } from './handlers.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../config/logger.js';

export const OCR_TYPES = ['ocr'];
export const GENERATION_TYPES = ['generate_quiz', 'generate_qna'];
const POLL_MS = 1000;
const SAFE_JOB_ERROR_CODES = new Set(['AI_UNAVAILABLE', 'NO_TEXT_FOUND', 'NOT_FOUND', 'VALIDATION_ERROR', 'UNSUPPORTED_FILE', 'INTERNAL']);

const timers = new Set();
const stopCallbacks = [];
let stopping = true;

// §12.1 startup recovery, in this order.
export async function recoverJobs() {
  await Job.updateMany(
    { status: 'running', attempts: { $gte: MAX_JOB_ATTEMPTS } },
    { $set: { status: 'failed', error: { code: 'INTERNAL', message: 'Something went wrong' } } },
  );
  await Job.updateMany({ status: 'running' }, { $set: { status: 'queued' } });
}

export async function cleanupTmp() {
  ensureDataDirs();
  const queued = await Job.find({ status: 'queued' }, { 'payload.tempFile': 1 }).lean();
  const keep = new Set();
  for (const job of queued) {
    const name = job.payload?.tempFile;
    if (typeof name === 'string' && name) keep.add(path.basename(name));
  }
  let entries = [];
  try {
    entries = await fs.promises.readdir(TMP_DIR, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (keep.has(entry.name)) continue;
    await fs.promises.rm(path.join(TMP_DIR, entry.name), { force: true }).catch(() => {});
  }
}

export async function startupJobs() {
  ensureDataDirs();
  await recoverJobs();
  await cleanupTmp();
}

export function claimJob(types) {
  return Job.findOneAndUpdate(
    { status: 'queued', type: { $in: types } },
    { $set: { status: 'running' }, $inc: { attempts: 1 } },
    { sort: { createdAt: 1 }, returnDocument: 'after' },
  );
}

export async function runJob(job) {
  const handler = handlers[job.type];
  try {
    if (!handler) throw new AppError(500, 'INTERNAL', 'Something went wrong');
    await handler(job);
  } catch (err) {
    const safe =
      err instanceof AppError && SAFE_JOB_ERROR_CODES.has(err.code)
        ? { code: err.code, message: err.message }
        : { code: 'INTERNAL', message: 'Something went wrong' };
    await Job.updateOne({ _id: job._id }, { $set: { status: 'failed', error: safe } });
    logger.warn({ jobId: String(job._id), type: job.type, code: safe.code }, 'job failed');
  }
}

function startLoop(types) {
  let active = true;
  stopCallbacks.push(() => {
    active = false;
  });
  const tick = async () => {
    if (stopping || !active) return;
    let didWork = false;
    try {
      const job = await claimJob(types);
      if (job) {
        didWork = true;
        await runJob(job);
      }
    } catch (err) {
      logger.error({ errName: err?.name }, 'worker loop error');
    }
    if (stopping || !active) return;
    if (didWork) {
      setImmediate(tick);
      return;
    }
    const timer = setTimeout(() => {
      timers.delete(timer);
      tick();
    }, POLL_MS);
    timers.add(timer);
  };
  tick();
}

export function startWorker() {
  stopping = false;
  startLoop(OCR_TYPES);
  startLoop(GENERATION_TYPES);
}

// Stop both loops from claiming. Running jobs are not awaited (§8.1).
export function stopWorker() {
  stopping = true;
  for (const timer of timers) clearTimeout(timer);
  timers.clear();
  for (const cb of stopCallbacks) cb();
  stopCallbacks.length = 0;
}
