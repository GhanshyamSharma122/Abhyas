import { Router } from 'express';
import * as learningPathController from '../controllers/learningPath.controller.js';
import { aiLimiter } from '../middlewares/rateLimit.js';
import {
  createPathSchema,
  stepExplainSchema,
  stepQuizSchema,
  validateBody,
} from '../middlewares/validate.js';

const router = Router();

router.get('/', learningPathController.list);
router.post('/', aiLimiter, validateBody(createPathSchema), learningPathController.create);
router.get('/:id', learningPathController.get);
router.delete('/:id', learningPathController.remove);
router.post('/:id/steps/:index/open', aiLimiter, learningPathController.openStep);
router.post('/:id/steps/:index/quiz', validateBody(stepQuizSchema), learningPathController.submitQuiz);
router.post('/:id/steps/:index/explain', aiLimiter, validateBody(stepExplainSchema), learningPathController.submitExplain);

export default router;
