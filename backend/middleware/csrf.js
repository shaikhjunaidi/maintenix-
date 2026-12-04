const crypto = require('crypto');
const AppError = require('../utils/AppError');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const EXEMPT_PATHS = new Set(['/api/auth/login']);

/**
 * Ensure the session holds a CSRF token and return it.
 */
function ensureCsrfToken(req) {
  if (!req.session) return null;
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  return req.session.csrfToken;
}

/**
 * Synchronizer-token CSRF protection for authenticated state-changing API requests.
 */
function verifyCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  if (EXEMPT_PATHS.has(req.originalUrl.split('?')[0])) {
    return next();
  }

  if (!req.session || !req.session.userId) {
    return next();
  }

  const expected = req.session.csrfToken;
  const provided = req.headers['x-csrf-token'] || req.body?._csrf;

  if (!expected || typeof provided !== 'string') {
    return next(new AppError('Missing or invalid CSRF token. Please refresh and try again.', 403));
  }

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');

  if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
    return next(new AppError('CSRF token mismatch. Please refresh and try again.', 403));
  }

  return next();
}

module.exports = {
  ensureCsrfToken,
  verifyCsrf,
};
