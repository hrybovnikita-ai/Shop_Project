import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { handle } from '../controllers/orders.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateId } from '../middleware/validate.js';

export const router = Router();
router.use(authenticate);
router.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: true,
  legacyHeaders: false,
}));

router.get('/', handle('list'));
router.post('/', handle('create'));
router.get('/:id', validateId, handle('get'));
router.post('/:id/cancel', validateId, handle('cancel'));
