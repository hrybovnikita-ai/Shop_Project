import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { config } from './config/env.js';
import { AppError } from './utils/AppError.js';
import { requestId } from './middleware/requestId.js';
import { requestLogger } from './middleware/requestLogger.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { api } from './routes/index.js';
import { getHealth } from './controllers/health.controller.js';

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(requestId, helmet(), requestLogger);
app.use(cors({
  origin(origin, callback) {
    const allowed = !origin || config.origins.includes(origin);
    callback(allowed ? null : new AppError('Origin not allowed', 403, 'CORS_DENIED'), allowed);
  },
  credentials: true,
}));
app.use(cookieParser());
app.use(express.json({ limit: config.jsonLimit }));

app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  standardHeaders: true,
  legacyHeaders: false,
}));

app.get('/health', getHealth);
app.use('/api/v1', api);
app.use(notFound, errorHandler);
