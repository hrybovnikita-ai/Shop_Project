import { Router } from 'express';
import { authenticate, admin } from '../middleware/authenticate.js';
import { handle } from '../controllers/products.controller.js';
import { validateId } from '../middleware/validate.js';

export const router = Router();
router.get('/', handle('list'));
router.get('/:id', validateId, handle('get'));
router.post('/', authenticate, admin, handle('create'));
router.put('/:id', authenticate, admin, validateId, handle('update'));
router.delete('/:id', authenticate, admin, validateId, handle('delete'));
router.post('/:id/restore', authenticate, admin, validateId, handle('restore'));
