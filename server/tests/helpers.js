const fs = require('fs');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const request = require('supertest');
const { connectDB, disconnectDB } = require('../src/db');
const { createApp } = require('../src/app');

let mongod;

async function setupTestDb() {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-secret-key-that-is-at-least-32-characters-long';
  process.env.ORGANIZER_EMAILS = 'org@campus.edu,org2@campus.edu';

  const localMongod = 'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe';
  const createOpts =
    !process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(localMongod)
      ? { binary: { systemBinary: localMongod } }
      : {};

  mongod = await MongoMemoryServer.create(createOpts);
  const uri = mongod.getUri();
  process.env.MONGODB_URI = uri;
  await connectDB(uri);
}

async function teardownTestDb() {
  await disconnectDB();
  if (mongod) {
    await mongod.stop();
    mongod = null;
  }
}

async function clearDatabase() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

function makeApp(options = {}) {
  // Disable rate limiter by default in most tests; dedicated test enables it
  return createApp({
    requireDb: true,
    authLimiter: options.authLimiter !== undefined ? options.authLimiter : null,
  });
}

async function signupAndGetAgent(app, { name, email, password }) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/signup')
    .set('X-Requested-With', 'campuspass')
    .send({ name, email, password });
  return { agent, res };
}

module.exports = {
  setupTestDb,
  teardownTestDb,
  clearDatabase,
  makeApp,
  signupAndGetAgent,
};
