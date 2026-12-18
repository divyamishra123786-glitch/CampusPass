const { getConfig } = require('./config');
const { connectDB } = require('./db');
const { createApp } = require('./app');

async function start() {
  let config;
  try {
    config = getConfig({ requireDb: true });
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  try {
    await connectDB(config.mongoUri);
    console.log('Connected to MongoDB');
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  const app = createApp({ requireDb: true });
  app.listen(config.port, () => {
    console.log(`CampusPass server listening on port ${config.port} (${config.nodeEnv})`);
  });
}

start();
