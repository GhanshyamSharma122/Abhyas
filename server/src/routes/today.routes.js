import { Router } from 'express';
import * as todayController from '../controllers/today.controller.js';
import { todayReviewSchema, validateBody } from '../middlewares/validate.js';

const router = Router();

router.get('/', todayController.getToday);
router.post('/review', validateBody(todayReviewSchema), todayController.review);

export default router;
