const { AppError } = require('../utils/errors');

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * CSRF protection for cookie-based authentication.
 * All state-changing API requests must include X-Requested-With: campuspass
 * and either have no body or use Content-Type: application/json.
 */
function csrfProtection(req, _res, next) {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  const requestedWith = req.get('X-Requested-With');
  if (requestedWith !== 'campuspass') {
    return next(
      new AppError(403, 'CSRF_ERROR', 'Missing or invalid X-Requested-With header')
    );
  }

  const contentType = req.get('Content-Type');
  const contentLength = Number(req.get('Content-Length') || 0);
  const hasTransferEncoding = Boolean(req.get('Transfer-Encoding'));
  const hasBody = contentLength > 0 || hasTransferEncoding;

  if (hasBody && !req.is('application/json')) {
    return next(
      new AppError(403, 'CSRF_ERROR', 'Content-Type must be application/json')
    );
  }

  if (contentType && !req.is('application/json')) {
    return next(
      new AppError(403, 'CSRF_ERROR', 'Content-Type must be application/json')
    );
  }

  return next();
}

module.exports = { csrfProtection };
