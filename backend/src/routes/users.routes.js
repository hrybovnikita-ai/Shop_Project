import { Router } from 'express';
import { handle } from '../controllers/users.controller.js';
import { authenticate } from '../middleware/authenticate.js';

export const router = Router();
router.use(authenticate);
router.get('/me', handle('getProfile'));
router.patch('/me', handle('updateProfile'));
router.patch('/me/password', handle('changePassword'));
router.get('/me/sessions', handle('listSessions'));
router.delete('/me/sessions/:sessionId', handle('revokeSession'));
router.post('/me/sessions/revoke-others', handle('revokeOtherSessions'));
router.post('/me/sessions/revoke-all', handle('revokeAllSessions'));
