import { Router } from 'express';
import * as tutorController from '../controllers/tutor.controller.js';
import { aiLimiter } from '../middlewares/rateLimit.js';
import {
  createTutorSchema,
  tutorAnswerSchema,
  tutorCommandSchema,
  tutorResumeSchema,
  validateBody,
} from '../middlewares/validate.js';

const router = Router();

router.get('/', tutorController.list);
router.post('/', aiLimiter, validateBody(createTutorSchema), tutorController.create);
router.post('/resume', validateBody(tutorResumeSchema), tutorController.resume);
router.get('/:id', tutorController.get);
router.delete('/:id', tutorController.remove);
router.post('/:id/answer', aiLimiter, validateBody(tutorAnswerSchema), tutorController.answer);
router.post('/:id/command', aiLimiter, validateBody(tutorCommandSchema), tutorController.command);

export default router;
