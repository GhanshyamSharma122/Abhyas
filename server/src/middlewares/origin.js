import { corsOrigins, normalizeOrigin } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const CHECKED_METHODS = new Set(['POST', 'PATCH', 'DELETE', 'PUT']);

export function originCheck(req, _res, next) {
  if (!CHECKED_METHODS.has(req.method)) return next();
  const origin = req.headers.origin;
  if (origin && !corsOrigins.includes(normalizeOrigin(origin))) {
    return next(new AppError(403, 'BAD_ORIGIN', 'Origin not allowed.'));
  }
  return next();
}
