import { Router } from 'express';
import * as quizController from '../controllers/quiz.controller.js';
import { LIMITS } from '../config/constants.js';
import {
  addQsSchema,
  createPdfSetSchema,
  createQuizSchema,
  listQuerySchema,
  patchSetSchema,
  quizAttemptSchema,
  validateBody,
  validateQuery,
} from '../middlewares/validate.js';
import { createSetUpload } from '../middlewares/upload.js';
import { aiLimiter } from '../middlewares/rateLimit.js';

const router = Router();

router.get('/', validateQuery(listQuerySchema), quizController.list);
router.post('/', aiLimiter, createSetUpload(createQuizSchema, createPdfSetSchema(LIMITS.quiz.max)), quizController.create);
router.get('/:id', quizController.get);
router.patch('/:id', validateBody(patchSetSchema('quiz')), quizController.patch);
router.delete('/:id', quizController.remove);
router.post('/:id/questions', aiLimiter, validateBody(addQsSchema('quiz')), quizController.addQuestions);
router.get('/:id/attempts', quizController.attempts);
router.post('/:id/attempts', validateBody(quizAttemptSchema), quizController.submitAttempt);

export default router;
