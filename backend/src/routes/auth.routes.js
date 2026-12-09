import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { handle } from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/authenticate.js';

export const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

router.get('/google/config', handle('googleConfig'));
router.post('/register', authLimiter, handle('register'));
router.post('/login', authLimiter, handle('login'));
router.post('/google', authLimiter, handle('google'));
router.post('/forgot-password', authLimiter, handle('forgotPassword'));
router.post('/reset-password', authLimiter, handle('resetPassword'));
router.post('/logout', authenticate, handle('logout'));
router.get('/me', authenticate, handle('me'));
