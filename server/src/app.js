const express = require('express');
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');
const { getConfig } = require('./config');
const { csrfProtection } = require('./middleware/csrf');
const { createAuthRouter } = require('./routes/auth');

function createApp(options = {}) {
  const config = getConfig({ requireDb: options.requireDb ?? false });
  const app = express();

  app.set('trust proxy', config.trustProxy);

  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());

  app.get('/health', (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(200).json({
      status: 'ok',
      db: dbReady ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', csrfProtection);
  app.use('/api/auth', createAuthRouter({ authLimiter: options.authLimiter }));

  return app;
}

module.exports = { createApp };
