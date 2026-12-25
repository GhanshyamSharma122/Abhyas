import { Router } from 'express';
import * as jobController from '../controllers/job.controller.js';
import { requireAuth } from '../middlewares/auth.js';

const router = Router();

router.get('/generation-jobs/:id', requireAuth, jobController.getGenerationJob);

export default router;
