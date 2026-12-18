const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { User, DUMMY_HASH } = require('../models/User');
const { getConfig } = require('../config');
const { validate } = require('../middleware/validate');
const { requireAuth, COOKIE_NAME } = require('../middleware/auth');
const { signupSchema, loginSchema } = require('../schemas/auth');
const { AppError } = require('../utils/errors');

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function signToken(user, jwtSecret) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, jwtSecret, {
    expiresIn: '7d',
  });
}

function getCookieOptions(isProd) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: SEVEN_DAYS_MS,
    path: '/',
  };
}

function createAuthRouter({ authLimiter } = {}) {
  const router = express.Router();
  const limitMiddleware = authLimiter || ((_req, _res, next) => next());

  router.post(
    '/signup',
    limitMiddleware,
    validate({ body: signupSchema }),
    async (req, res, next) => {
      try {
        const { name, email, password } = req.body;
        const config = getConfig({ requireDb: false });

        const existing = await User.findOne({ email });
        if (existing) {
          return next(
            new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists')
          );
        }

        const role = config.organizerEmails.has(email) ? 'organizer' : 'student';
        const passwordHash = await User.hashPassword(password);
        const user = await User.create({ name, email, passwordHash, role });

        const token = signToken(user, config.jwtSecret);
        res.cookie(COOKIE_NAME, token, getCookieOptions(config.isProd));

        return res.status(201).json({ user: user.toJSON() });
      } catch (err) {
        if (err && err.code === 11000) {
          return next(
            new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists')
          );
        }
        return next(err);
      }
    }
  );

  router.post(
    '/login',
    limitMiddleware,
    validate({ body: loginSchema }),
    async (req, res, next) => {
      try {
        const { email, password } = req.body;
        const config = getConfig({ requireDb: false });

        const user = await User.findOne({ email }).select('+passwordHash');
        if (!user) {
          // Constant-time mitigation against account enumeration
          await bcrypt.compare(password, DUMMY_HASH);
          return next(
            new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password')
          );
        }

        const matches = await user.comparePassword(password);
        if (!matches) {
          return next(
            new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password')
          );
        }

        const token = signToken(user, config.jwtSecret);
        res.cookie(COOKIE_NAME, token, getCookieOptions(config.isProd));

        return res.status(200).json({ user: user.toJSON() });
      } catch (err) {
        return next(err);
      }
    }
  );

  router.post('/logout', (_req, res) => {
    const config = getConfig({ requireDb: false });
    res.clearCookie(COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProd,
      path: '/',
    });
    return res.status(200).json({ ok: true });
  });

  router.get('/me', requireAuth, (req, res) => {
    return res.status(200).json({ user: req.user.toJSON() });
  });

  return router;
}

module.exports = { createAuthRouter };
