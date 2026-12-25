import { Router } from 'express';
import * as mistakeController from '../controllers/mistake.controller.js';
import { mistakePatchSchema, validateBody } from '../middlewares/validate.js';

const router = Router();

router.get('/', mistakeController.list);
router.patch('/:id', validateBody(mistakePatchSchema), mistakeController.patch);
router.delete('/:id', mistakeController.remove);

export default router;
