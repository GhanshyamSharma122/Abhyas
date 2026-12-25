import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import { DATA_DIR } from '../config/env.js';
import { PDF_MAX_BYTES, IMAGE_MAX_BYTES, AUDIO_MAX_BYTES } from '../config/constants.js';
import { AppError } from '../utils/AppError.js';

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

function validationError(error) {
  const details = error.details.map((d) => ({ field: d.path.join('.') || 'body', message: d.message }));
  return new AppError(422, 'VALIDATION_ERROR', details[0]?.message ?? 'Invalid request body', details);
}

// Validates multipart text fields after Multer has parsed them.
export function validateMultipartBody(schema) {
  return (req, _res, next) => {
    const { error, value } = schema.validate(req.body ?? {}, { abortEarly: false, stripUnknown: false, convert: true });
    if (error) return next(validationError(error));
    req.valid = { ...(req.valid ?? {}), body: value };
    return next();
  };
}

// POST /quizzes and /qna-sets accept JSON bodies and multipart PDF uploads on the same path (§10, §17).
export function createSetUpload(jsonSchema, pdfSchema) {
  const pdfMiddleware = uploadPdf.single('file');
  return (req, res, next) => {
    if (!req.is('multipart/form-data')) {
      const { error, value } = jsonSchema.validate(req.body ?? {}, { abortEarly: false, stripUnknown: false, convert: true });
      if (error) return next(validationError(error));
      req.valid = { ...(req.valid ?? {}), body: value };
      return next();
    }
    return pdfMiddleware(req, res, (err) => {
      if (err) return next(err);
      const { error, value } = pdfSchema.validate(req.body ?? {}, { abortEarly: false, stripUnknown: false, convert: true });
      if (error) {
        if (req.file?.path) fs.rmSync(req.file.path, { force: true });
        return next(validationError(error));
      }
      req.valid = { ...(req.valid ?? {}), body: value };
      return next();
    });
  };
}
