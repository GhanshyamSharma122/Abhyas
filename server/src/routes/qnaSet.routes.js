import { Router } from 'express';
import * as qnaSetController from '../controllers/qnaSet.controller.js';
import { LIMITS } from '../config/constants.js';
import {
  addQsSchema,
  createPdfSetSchema,
  createQnaSchema,
  followUpGradeSchema,
  followUpSchema,
  listQuerySchema,
  patchSetSchema,
  qnaAttemptSchema,
  validateBody,
  validateQuery,
} from '../middlewares/validate.js';
import { createSetUpload } from '../middlewares/upload.js';
import { aiLimiter } from '../middlewares/rateLimit.js';

const router = Router();

router.get('/', validateQuery(listQuerySchema), qnaSetController.list);
router.post('/', aiLimiter, createSetUpload(createQnaSchema, createPdfSetSchema(LIMITS.qna.max)), qnaSetController.create);
router.get('/:id', qnaSetController.get);
router.patch('/:id', validateBody(patchSetSchema('qna')), qnaSetController.patch);
router.delete('/:id', qnaSetController.remove);
router.post('/:id/questions', aiLimiter, validateBody(addQsSchema('qna')), qnaSetController.addQuestions);
router.get('/:id/attempts', qnaSetController.attempts);
router.post('/:id/attempts', aiLimiter, validateBody(qnaAttemptSchema), qnaSetController.submitAttempt);
router.post('/:id/follow-up', aiLimiter, validateBody(followUpSchema), qnaSetController.followUp);
router.post('/:id/follow-up/grade', aiLimiter, validateBody(followUpGradeSchema), qnaSetController.followUpGrade);

export default router;
