import { Router } from 'express';
import * as sampleController from '../controllers/sample.controller.js';

const router = Router();

router.post('/', sampleController.load);

export default router;
