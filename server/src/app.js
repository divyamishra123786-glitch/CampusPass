const express = require('express');
const mongoose = require('mongoose');
const { getConfig } = require('./config');

function createApp(options = {}) {
  const config = getConfig({ requireDb: options.requireDb ?? false });
  const app = express();

  app.set('trust proxy', config.trustProxy);

  app.get('/health', (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(200).json({
      status: 'ok',
      db: dbReady ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    });
  });

  return app;
}

module.exports = { createApp };
