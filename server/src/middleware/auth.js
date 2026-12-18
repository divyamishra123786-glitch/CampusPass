const jwt = require('jsonwebtoken');
const { User } = require('../models/User');
const { getConfig } = require('../config');
const { AppError } = require('../utils/errors');

const COOKIE_NAME = 'campuspass_token';

async function resolveUserFromRequest(req) {
  const token = req.cookies && req.cookies[COOKIE_NAME];
  if (!token || typeof token !== 'string') return null;

  const { jwtSecret } = getConfig({ requireDb: false });
  const payload = jwt.verify(token, jwtSecret);
  if (!payload || !payload.sub) return null;

  const user = await User.findById(payload.sub);
  return user || null;
}

/**
 * Require a valid authenticated user via JWT cookie.
 */
async function requireAuth(req, _res, next) {
  try {
    const user = await resolveUserFromRequest(req);
    if (!user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    req.user = user;
    return next();
  } catch (_err) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired session'));
  }
}

/**
 * Attach req.user if a valid session cookie is present; otherwise continue with req.user = null.
 */
async function optionalAuth(req, _res, next) {
  try {
    req.user = await resolveUserFromRequest(req);
  } catch (_err) {
    req.user = null;
  }
  return next();
}

/**
 * Require an authenticated user with a specific role.
 */
function requireRole(role) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (req.user.role !== role) {
      return next(new AppError(403, 'FORBIDDEN', 'Insufficient permissions'));
    }
    return next();
  };
}

module.exports = {
  COOKIE_NAME,
  requireAuth,
  optionalAuth,
  requireRole,
};
