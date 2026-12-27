import { Router } from 'express';
import authRoutes from './auth.routes.js';
import quizRoutes from './quiz.routes.js';
import qnaSetRoutes from './qnaSet.routes.js';
import mistakeRoutes from './mistake.routes.js';
import mediaRoutes from './media.routes.js';
import jobRoutes from './job.routes.js';
import statsRoutes from './stats.routes.js';
import sampleRoutes from './sample.routes.js';
import learningPathRoutes from './learningPath.routes.js';
import todayRoutes from './today.routes.js';
import tutorRoutes from './tutor.routes.js';
import { requireAuth } from '../middlewares/auth.js';
import { dbIsUp } from '../config/db.js';
import { respond } from '../utils/respond.js';

const router = Router();

router.get('/health', (_req, res) => {
  if (dbIsUp()) return respond(res, { status: 'ok', db: 'up' });
  return res.status(503).json({
    success: false,
    error: { code: 'INTERNAL', message: 'Database is not connected', details: [] },
  });
});

router.use('/auth', authRoutes);
router.use('/quizzes', requireAuth, quizRoutes);
router.use('/qna-sets', requireAuth, qnaSetRoutes);
router.use('/mistakes', requireAuth, mistakeRoutes);
router.use('/', mediaRoutes);
router.use('/', jobRoutes);
router.use('/stats', requireAuth, statsRoutes);
router.use('/samples', requireAuth, sampleRoutes);
router.use('/paths', requireAuth, learningPathRoutes);
router.use('/today', requireAuth, todayRoutes);
router.use('/tutor', requireAuth, tutorRoutes);

export default router;
