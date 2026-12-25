import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/respond.js';
import { logger } from '../config/logger.js';

export function apiNotFound(_req, _res, next) {
  next(new AppError(404, 'NOT_FOUND', 'Not found.'));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof AppError) {
    return sendError(res, err.status, err.code, err.message, err.details ?? []);
  }
  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err?.status === 400 && 'body' in err)) {
    return sendError(res, 400, 'INVALID_JSON', 'Request body is not valid JSON');
  }
  if (err?.type === 'entity.too.large') {
    return sendError(res, 413, 'FILE_TOO_LARGE', 'Request body is too large');
  }
  if (err?.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') return sendError(res, 413, 'FILE_TOO_LARGE', 'File is too large');
    return sendError(res, 422, 'VALIDATION_ERROR', 'Invalid file upload', [{ field: err.field ?? 'file', message: err.message }]);
  }
  logger.error({ requestId: req.id, errName: err?.name }, 'unhandled error');
  return sendError(res, 500, 'INTERNAL', 'Something went wrong');
}
