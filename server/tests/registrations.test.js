const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  setupTestDb,
  teardownTestDb,
  clearDatabase,
  makeApp,
  signupAndGetAgent,
} = require('./helpers');

function eventPayload(overrides = {}) {
  const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const endsAt = new Date(Date.now() + 26 * 60 * 60 * 1000).toISOString();
  return {
    title: 'Limited Seat Workshop',
    description: 'Hands-on workshop.',
    category: 'Workshop',
    venue: 'Lab 101',
    startsAt,
    endsAt,
    capacity: 5,
    accent: '#2ec4b6',
    published: true,
    ...overrides,
  };
}

describe('Race-Safe Registration, Cancellation & QR Ownership', () => {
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

  it('allows exactly 5 of 20 simultaneous registrations when capacity is 5', async () => {
    const { agent: org } = await signupAndGetAgent(app, {
      name: 'Org',
      email: 'org@campus.edu',
      password: 'Password123',
    });

    const evRes = await org
      .post('/api/events')
      .set('X-Requested-With', 'campuspass')
      .send(eventPayload({ capacity: 5 }));
    const eventId = evRes.body.event._id;

    const students = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        signupAndGetAgent(app, {
          name: `Student ${i}`,
          email: `student${i}@campus.edu`,
          password: 'Password123',
        })
      )
    );

    const results = await Promise.all(
      students.map(({ agent }) =>
        agent
          .post(`/api/events/${eventId}/register`)
          .set('X-Requested-With', 'campuspass')
      )
    );

    const successes = results.filter((r) => r.status === 201);
    const fullErrors = results.filter((r) => r.status === 409);

    assert.equal(successes.length, 5);
    assert.equal(fullErrors.length, 15);

    const detail = await org.get(`/api/events/${eventId}`);
    assert.equal(detail.body.event.registeredCount, 5);
    assert.equal(detail.body.event.seatsLeft, 0);
  });

  it('blocks double registration and frees a seat on cancel', async () => {
    const { agent: org } = await signupAndGetAgent(app, {
      name: 'Org',
      email: 'org@campus.edu',
      password: 'Password123',
    });
    const { agent: student } = await signupAndGetAgent(app, {
      name: 'Student',
      email: 'student@campus.edu',
      password: 'Password123',
    });

    const evRes = await org
      .post('/api/events')
      .set('X-Requested-With', 'campuspass')
      .send(eventPayload({ capacity: 1 }));
    const eventId = evRes.body.event._id;

    const first = await student
      .post(`/api/events/${eventId}/register`)
      .set('X-Requested-With', 'campuspass');
    assert.equal(first.status, 201);
    assert.equal(first.body.registration.ticketCode.length, 10);

    const dup = await student
      .post(`/api/events/${eventId}/register`)
      .set('X-Requested-With', 'campuspass');
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, 'ALREADY_REGISTERED');

    const regId = first.body.registration._id;
    const cancel = await student
      .delete(`/api/registrations/${regId}`)
      .set('X-Requested-With', 'campuspass');
    assert.equal(cancel.status, 200);

    const detail = await org.get(`/api/events/${eventId}`);
    assert.equal(detail.body.event.registeredCount, 0);
    assert.equal(detail.body.event.seatsLeft, 1);
  });

  it('serves QR SVG only to ticket owner', async () => {
    const { agent: org } = await signupAndGetAgent(app, {
      name: 'Org',
      email: 'org@campus.edu',
      password: 'Password123',
    });
    const { agent: owner } = await signupAndGetAgent(app, {
      name: 'Owner',
      email: 'owner@campus.edu',
      password: 'Password123',
    });
    const { agent: stranger } = await signupAndGetAgent(app, {
      name: 'Stranger',
      email: 'stranger@campus.edu',
      password: 'Password123',
    });

    const evRes = await org
      .post('/api/events')
      .set('X-Requested-With', 'campuspass')
      .send(eventPayload());
    const regRes = await owner
      .post(`/api/events/${evRes.body.event._id}/register`)
      .set('X-Requested-With', 'campuspass');
    const regId = regRes.body.registration._id;

    const qrOwner = await owner.get(`/api/registrations/${regId}/qr`);
    assert.equal(qrOwner.status, 200);
    assert.match(qrOwner.headers['content-type'], /image\/svg\+xml/);
    const svgText = qrOwner.text || qrOwner.body.toString('utf8');
    assert.match(svgText, /<svg/);

    const qrStranger = await stranger.get(`/api/registrations/${regId}/qr`);
    assert.equal(qrStranger.status, 404);
  });

  it('blocks registration for ended events', async () => {
    const { agent: org } = await signupAndGetAgent(app, {
      name: 'Org',
      email: 'org@campus.edu',
      password: 'Password123',
    });
    const { agent: student } = await signupAndGetAgent(app, {
      name: 'Student',
      email: 'student@campus.edu',
      password: 'Password123',
    });

    const pastStart = new Date(Date.now() - 4 * 3600 * 1000).toISOString();
    const pastEnd = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
    const evRes = await org
      .post('/api/events')
      .set('X-Requested-With', 'campuspass')
      .send(eventPayload({ startsAt: pastStart, endsAt: pastEnd }));

    const regRes = await student
      .post(`/api/events/${evRes.body.event._id}/register`)
      .set('X-Requested-With', 'campuspass');
    assert.equal(regRes.status, 400);
    assert.equal(regRes.body.error.code, 'EVENT_ENDED');
  });
});
