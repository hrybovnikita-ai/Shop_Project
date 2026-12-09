import { Router } from 'express';
import { handle } from '../controllers/cart.controller.js';
import { authenticate } from '../middleware/authenticate.js';
export const router = Router();
router.use(authenticate);
router.get('/', handle('get'));
router.post('/items', handle('addItem'));
router.patch('/items/:id', handle('updateItem'));
router.delete('/items/:id', handle('removeItem'));
