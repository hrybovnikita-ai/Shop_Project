import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authenticate, admin } from '../middleware/authenticate.js';
import { handle } from '../controllers/admin.controller.js';
import { validateId } from '../middleware/validate.js';

export const router = Router();
router.use(authenticate, admin);
router.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
}));

router.get('/stats', handle('stats'));
router.get('/products', handle('products'));
router.get('/users', handle('users'));
router.get('/orders', handle('orders'));
router.get('/orders/:id', validateId, handle('order'));
router.patch('/orders/:id', validateId, handle('updateOrder'));
router.patch('/products/:id/stock', validateId, handle('adjustStock'));
router.post('/products/:id/restore', validateId, handle('restoreProduct'));
