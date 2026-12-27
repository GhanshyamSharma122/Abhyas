import * as mediaService from '../services/media.service.js';
import * as ttsService from '../services/tts.service.js';
import * as translateService from '../services/translate.service.js';
import { AppError } from '../utils/AppError.js';
import { respond } from '../utils/respond.js';

export async function transcribe(req, res) {
  if (!req.file) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Audio file is required.', [{ field: 'audio', message: 'Audio file is required.' }]);
  }
  const out = await mediaService.transcribe({
    userId: req.user._id,
    buffer: req.file.buffer,
    filename: req.file.originalname,
    language: req.valid.body.language,
  });
  return respond(res, out);
}

export async function startOcr(req, res) {
  if (!req.file) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Image file is required.', [{ field: 'image', message: 'Image file is required.' }]);
  }
  const out = await mediaService.startOcrJob({
    userId: req.user._id,
    buffer: req.file.buffer,
    filename: req.file.originalname,
    language: req.valid.body.language,
  });
  return respond(res, { jobId: out.jobId }, 202);
}

export async function getOcrJob(req, res) {
  return respond(res, await mediaService.getOcrJob(req.user._id, req.params.id));
}

export async function speech(req, res) {
  const audio = await ttsService.speak({
    userId: req.user._id,
    text: req.valid.body.text,
    language: req.valid.body.language,
  });
  res.set('Content-Type', 'audio/wav');
  res.set('Content-Length', String(audio.length));
  return res.status(200).send(audio);
}

export async function translate(req, res) {
  const out = await translateService.translateText({
    userId: req.user._id,
    text: req.valid.body.text,
    sourceLanguage: req.valid.body.sourceLanguage,
    targetLanguage: req.valid.body.targetLanguage,
  });
  return respond(res, out);
}
