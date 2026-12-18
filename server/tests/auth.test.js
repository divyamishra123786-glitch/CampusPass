const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createApp } = require('../src/app');
const { User } = require('../src/models/User');
const {
  setupTestDb,
  teardownTestDb,
  clearDatabase,
  makeApp,
  signupAndGetAgent,
} = require('./helpers');

describe('Auth, CSRF, NoSQL Injection & Rate Limiting', () => {
  let app;

  before(async () => {
    await setupTestDb();
    app = makeApp();
  });

  after(async () => {
    await teardownTestDb();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  it('GET /health returns ok and connected db', async () => {
    const res = await request(app).get('/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.db, 'connected');
  });

  it('signs up a student by default and sets httpOnly SameSite=Lax cookie', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .set('X-Requested-With', 'campuspass')
      .send({
        name: 'Alex Rivera',
        email: 'alex@campus.edu',
        password: 'Password123',
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, 'alex@campus.edu');
    assert.equal(res.body.user.role, 'student');
    assert.equal(res.body.user.passwordHash, undefined);

    const setCookie = res.headers['set-cookie']?.[0] || '';
    assert.match(setCookie, /campuspass_token=/);
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Lax/i);
  });

  it('assigns organizer role only when email is in ORGANIZER_EMAILS', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .set('X-Requested-With', 'campuspass')
      .send({
        name: 'Maya Lin',
        email: 'ORG@campus.edu',
        password: 'Password123',
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'organizer');
  });

  it('rejects client-supplied role field on signup (strict schema)', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .set('X-Requested-With', 'campuspass')
      .send({
        name: 'Sneaky Student',
        email: 'sneaky@campus.edu',
        password: 'Password123',
        role: 'organizer',
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  });

  it('rejects weak passwords and duplicate emails', async () => {
    const weak = await request(app)
      .post('/api/auth/signup')
      .set('X-Requested-With', 'campuspass')
      .send({
        name: 'Alex',
        email: 'alex@campus.edu',
        password: 'short',
      });
    assert.equal(weak.status, 400);

    await request(app)
      .post('/api/auth/signup')
      .set('X-Requested-With', 'campuspass')
      .send({
        name: 'Alex',
        email: 'alex@campus.edu',
        password: 'Password123',
      });

    const dup = await request(app)
      .post('/api/auth/signup')
      .set('X-Requested-With', 'campuspass')
      .send({
        name: 'Alex 2',
        email: 'alex@campus.edu',
        password: 'Password123',
      });
    assert.equal(dup.status, 409);
  });

  it('returns generic error for both wrong password and unknown email on login', async () => {
    await request(app)
      .post('/api/auth/signup')
      .set('X-Requested-With', 'campuspass')
      .send({
        name: 'Alex',
        email: 'alex@campus.edu',
        password: 'Password123',
      });

    const wrongPass = await request(app)
      .post('/api/auth/login')
      .set('X-Requested-With', 'campuspass')
      .send({ email: 'alex@campus.edu', password: 'WrongPassword1' });

    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .set('X-Requested-With', 'campuspass')
      .send({ email: 'nobody@campus.edu', password: 'WrongPassword1' });

    assert.equal(wrongPass.status, 401);
    assert.equal(unknownEmail.status, 401);
    assert.equal(wrongPass.body.error.message, 'Invalid email or password');
    assert.equal(unknownEmail.body.error.message, 'Invalid email or password');
  });

  it('blocks state-changing requests missing X-Requested-With or with non-JSON Content-Type', async () => {
    const noHeader = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alex@campus.edu', password: 'Password123' });
    assert.equal(noHeader.status, 403);
    assert.equal(noHeader.body.error.code, 'CSRF_ERROR');

    const badContentType = await request(app)
      .post('/api/auth/login')
      .set('X-Requested-With', 'campuspass')
      .set('Content-Type', 'text/plain')
      .send('{"email":"a@b.com"}');
    assert.equal(badContentType.status, 403);
    assert.equal(badContentType.body.error.code, 'CSRF_ERROR');
  });

  it('rejects NoSQL injection objects in body and query', async () => {
    const bodyInjection = await request(app)
      .post('/api/auth/login')
      .set('X-Requested-With', 'campuspass')
      .send({ email: { $gt: '' }, password: 'Password123' });
    assert.equal(bodyInjection.status, 400);

    const queryInjection = await request(app).get('/api/events?q[$gt]=');
    assert.equal(queryInjection.status, 400);
  });

  it('returns 401 for tampered token and deleted user with valid cookie', async () => {
    const { agent, res } = await signupAndGetAgent(app, {
      name: 'Temp User',
      email: 'temp@campus.edu',
      password: 'Password123',
    });
    assert.equal(res.status, 201);

    const meOk = await agent.get('/api/auth/me');
    assert.equal(meOk.status, 200);

    await User.deleteOne({ email: 'temp@campus.edu' });
    const meDeleted = await agent.get('/api/auth/me');
    assert.equal(meDeleted.status, 401);

    const badToken = jwt.sign({ sub: res.body.user._id }, 'wrong-secret-key-12345678901234567890');
    const meTampered = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `campuspass_token=${badToken}`);
    assert.equal(meTampered.status, 401);
  });

  it('rate limits repeated login attempts', async () => {
    const limitedApp = createApp({ requireDb: true });
    for (let i = 0; i < 10; i += 1) {
      const r = await request(limitedApp)
        .post('/api/auth/login')
        .set('X-Requested-With', 'campuspass')
        .send({ email: 'nobody@campus.edu', password: 'Password123' });
      assert.equal(r.status, 401);
    }

    const blocked = await request(limitedApp)
      .post('/api/auth/login')
      .set('X-Requested-With', 'campuspass')
      .send({ email: 'nobody@campus.edu', password: 'Password123' });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.error.code, 'RATE_LIMITED');
  });
});
