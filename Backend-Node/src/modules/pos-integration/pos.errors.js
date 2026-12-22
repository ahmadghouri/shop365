const logger = require('../../config/logger');

/** An error the partner API answers with `{ error: { code, message, details } }`. */
class PosError extends Error {
  constructor(status, code, message, details = {}) {
    super(message);
    this.name = 'PosError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function sendPosError(res, status, code, message, details = {}) {
  res.locals.posErrorCode = code;
  return res.status(status).json({ error: { code, message, details } });
}

/** Router-level 404: unknown path or method under /api/pos/v1. */
function posNotFound(req, res) {
  sendPosError(res, 404, 'NOT_FOUND', 'Not found');
}

/** The partner API's error handler, so the global `{ message }` handler never answers it. */
// eslint-disable-next-line no-unused-vars
function posErrorHandler(err, req, res, next) {
  if (err instanceof PosError) {
    return sendPosError(res, err.status, err.code, err.message, err.details);
  }
  if (err.name === 'ZodError') {
    const issues = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    return sendPosError(res, 400, 'VALIDATION_ERROR', 'Validation failed', { issues });
  }
  if (err.type === 'entity.too.large') {
    return sendPosError(res, 413, 'PAYLOAD_TOO_LARGE', 'Body is larger than 1 MB');
  }
  if (err.type === 'entity.parse.failed') {
    return sendPosError(res, 400, 'VALIDATION_ERROR', 'Body is not valid JSON', {
      issues: [{ path: '', message: 'Invalid JSON' }],
    });
  }
  logger.error({ err, path: req.path }, 'POS partner API error');
  return sendPosError(res, 500, 'INTERNAL_ERROR', 'Something went wrong');
}

module.exports = { PosError, sendPosError, posNotFound, posErrorHandler };
