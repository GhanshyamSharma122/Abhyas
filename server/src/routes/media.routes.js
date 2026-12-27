import { Router } from 'express';
import * as mediaController from '../controllers/media.controller.js';
import { requireAuth } from '../middlewares/auth.js';
import { aiLimiter } from '../middlewares/rateLimit.js';
import { uploadAudio, uploadImage, validateMultipartBody } from '../middlewares/upload.js';
import { multipartLanguageSchema, speechSchema, translateSchema, validateBody } from '../middlewares/validate.js';

const router = Router();

router.post(
  '/transcriptions',
  requireAuth,
  aiLimiter,
  uploadAudio.single('audio'),
  validateMultipartBody(multipartLanguageSchema),
  mediaController.transcribe,
);
router.post(
  '/ocr-jobs',
  requireAuth,
  aiLimiter,
  uploadImage.single('image'),
  validateMultipartBody(multipartLanguageSchema),
  mediaController.startOcr,
);
router.get('/ocr-jobs/:id', requireAuth, mediaController.getOcrJob);
router.post('/speech', requireAuth, aiLimiter, validateBody(speechSchema), mediaController.speech);
router.post('/translate', requireAuth, aiLimiter, validateBody(translateSchema), mediaController.translate);

export default router;
