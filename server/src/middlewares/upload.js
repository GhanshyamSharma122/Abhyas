import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import { DATA_DIR } from '../config/env.js';
import { PDF_MAX_BYTES, IMAGE_MAX_BYTES, AUDIO_MAX_BYTES } from '../config/constants.js';

export const TMP_DIR = path.join(DATA_DIR, 'tmp');

export function ensureDataDirs() {
  fs.mkdirSync(TMP_DIR, { recursive: true });
  fs.mkdirSync(path.join(DATA_DIR, 'tts'), { recursive: true });
}

ensureDataDirs();

const pdfStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureDataDirs();
    cb(null, TMP_DIR);
  },
  filename(_req, _file, cb) {
    cb(null, `${randomUUID()}.pdf`);
  },
});

const common = { files: 1, fields: 10 };

export const uploadPdf = multer({ storage: pdfStorage, limits: { ...common, fileSize: PDF_MAX_BYTES } });
export const uploadImage = multer({ storage: multer.memoryStorage(), limits: { ...common, fileSize: IMAGE_MAX_BYTES } });
export const uploadAudio = multer({ storage: multer.memoryStorage(), limits: { ...common, fileSize: AUDIO_MAX_BYTES } });
