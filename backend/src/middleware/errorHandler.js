import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

export const notFound = (req, res, next) => next(new AppError('Route not found', 404, 'NOT_FOUND'));

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Internal server error';

  if (err instanceof AppError) {
    status = err.status;
    code = err.code || 'APP_ERROR';
    message = err.message;
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'Invalid request body';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request body too large';
  }

  if (status >= 500) {
    logger.error('request_failed', {
      requestId: req.id,
      path: req.originalUrl,
      error: err.message,
      stack: err.stack,
    });
  } else {
    logger.warn('request_rejected', {
      requestId: req.id,
      path: req.originalUrl,
      status,
      code,
      message,
    });
  }

  res.status(status).json({
    success: false,
    error: { code, message, requestId: req.id },
  });
}
