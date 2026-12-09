import { AppError } from '../utils/AppError.js';
export const validateId = (req, res, next) => /^[a-zA-Z0-9_-]{1,64}$/.test(req.params.id || '') ? next() : next(new AppError('Invalid resource ID', 400, 'VALIDATION_ERROR'));
