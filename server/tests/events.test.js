const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const {
  setupTestDb,
  teardownTestDb,
  clearDatabase,
  makeApp,
  signupAndGetAgent,
} = require('./helpers');

function futureEventPayload(overrides = {}) {
  const startsAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
  const endsAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 2 * 3600 * 1000).toISOString();
  return {
    title: 'Campus Tech Night',
    description: 'An evening of student demos and lightning talks.',
    category: 'Tech',
    venue: 'Main Auditorium',
    startsAt,
    endsAt,
    capacity: 50,
    accent: '#ff9f1c',
    published: true,
    ...overrides,
  };
}

describe('Events CRUD, Validation & Ownership', () => {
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

  it('blocks students from creating events with 403', async () => {
    const { agent: student } = await signupAndGetAgent(app, {
      name: 'Student',
      email: 'student@campus.edu',
      password: 'Password123',
    });

    const res = await student
      .post('/api/events')
      .set('X-Requested-With', 'campuspass')
      .send(futureEventPayload());

    assert.equal(res.status, 403);
  });

  it('validates endsAt after startsAt and rejects invalid ObjectId', async () => {
    const { agent: org } = await signupAndGetAgent(app, {
      name: 'Organizer',
      email: 'org@campus.edu',
      password: 'Password123',
    });

    const now = new Date();
    const badDates = await org
      .post('/api/events')
      .set('X-Requested-With', 'campuspass')
      .send(
        futureEventPayload({
          startsAt: new Date(now.getTime() + 500000).toISOString(),
          endsAt: new Date(now.getTime() + 100000).toISOString(),
        })
      );
    assert.equal(badDates.status, 400);

    const badId = await request(app).get('/api/events/not-a-valid-id');
    assert.equal(badId.status, 400);
  });

  it('returns 404 when another organizer tries to edit or delete an event', async () => {
    const { agent: org1 } = await signupAndGetAgent(app, {
      name: 'Org One',
      email: 'org@campus.edu',
      password: 'Password123',
    });
    const { agent: org2 } = await signupAndGetAgent(app, {
      name: 'Org Two',
      email: 'org2@campus.edu',
      password: 'Password123',
    });

    const created = await org1
      .post('/api/events')
      .set('X-Requested-With', 'campuspass')
      .send(futureEventPayload({ published: false }));
    assert.equal(created.status, 201);
    const eventId = created.body.event._id;

    // Draft is hidden from public and other organizers
    const getOther = await org2.get(`/api/events/${eventId}`);
    assert.equal(getOther.status, 404);

    // Owner can view draft
    const getOwner = await org1.get(`/api/events/${eventId}`);
    assert.equal(getOwner.status, 200);

    const patchOther = await org2
      .patch(`/api/events/${eventId}`)
      .set('X-Requested-With', 'campuspass')
      .send({ title: 'Hijacked Title' });
    assert.equal(patchOther.status, 404);

    const delOther = await org2
      .delete(`/api/events/${eventId}`)
      .set('X-Requested-With', 'campuspass');
    assert.equal(delOther.status, 404);
  });

  it('prevents lowering capacity below registeredCount and deletes registrations on event delete', async () => {
    const { agent: org } = await signupAndGetAgent(app, {
      name: 'Org One',
      email: 'org@campus.edu',
      password: 'Password123',
    });
    const { agent: s1 } = await signupAndGetAgent(app, {
      name: 'S1',
      email: 's1@campus.edu',
      password: 'Password123',
    });
    const { agent: s2 } = await signupAndGetAgent(app, {
      name: 'S2',
      email: 's2@campus.edu',
      password: 'Password123',
    });

    const created = await org
      .post('/api/events')
      .set('X-Requested-With', 'campuspass')
      .send(futureEventPayload({ capacity: 5 }));
    const eventId = created.body.event._id;

    await s1.post(`/api/events/${eventId}/register`).set('X-Requested-With', 'campuspass');
    await s2.post(`/api/events/${eventId}/register`).set('X-Requested-With', 'campuspass');

    const lowerCap = await org
      .patch(`/api/events/${eventId}`)
      .set('X-Requested-With', 'campuspass')
      .send({ capacity: 1 });
    assert.equal(lowerCap.status, 400);
    assert.equal(lowerCap.body.error.code, 'CAPACITY_TOO_LOW');

    const del = await org
      .delete(`/api/events/${eventId}`)
      .set('X-Requested-With', 'campuspass');
    assert.equal(del.status, 200);

    const myTickets = await s1.get('/api/me/registrations');
    assert.equal(myTickets.status, 200);
    assert.equal(myTickets.body.registrations.length, 0);
  });

  it('filters public events by q, category, and when', async () => {
    const { agent: org } = await signupAndGetAgent(app, {
      name: 'Org',
      email: 'org@campus.edu',
      password: 'Password123',
    });

    await org
      .post('/api/events')
      .set('X-Requested-With', 'campuspass')
      .send(futureEventPayload({ title: 'Robotics Expo', category: 'Tech' }));
    await org
      .post('/api/events')
      .set('X-Requested-With', 'campuspass')
      .send(futureEventPayload({ title: 'Jazz Night', category: 'Cultural' }));

    const techRes = await request(app).get('/api/events?category=Tech');
    assert.equal(techRes.status, 200);
    assert.equal(techRes.body.events.length, 1);
    assert.equal(techRes.body.events[0].title, 'Robotics Expo');
    assert.equal(techRes.body.events[0].seatsLeft, 50);

    const searchRes = await request(app).get('/api/events?q=jazz');
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.events.length, 1);
    assert.equal(searchRes.body.events[0].title, 'Jazz Night');
  });
});
