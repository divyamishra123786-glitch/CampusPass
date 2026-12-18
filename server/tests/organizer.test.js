const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
  setupTestDb,
  teardownTestDb,
  clearDatabase,
  makeApp,
  signupAndGetAgent,
} = require('./helpers');

function eventPayload(title = 'Check-in Event') {
  const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const endsAt = new Date(Date.now() + 26 * 60 * 60 * 1000).toISOString();
  return {
    title,
    description: 'Event for check-in tests.',
    category: 'Talk',
    venue: 'Hall A',
    startsAt,
    endsAt,
    capacity: 20,
    accent: '#e83f8b',
    published: true,
  };
}

describe('Organizer Dashboard, Check-in & CSV Export', () => {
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

  it('handles check-in success, already checked in, wrong event, unknown code and cancelled', async () => {
    const { agent: org } = await signupAndGetAgent(app, {
      name: 'Org',
      email: 'org@campus.edu',
      password: 'Password123',
    });
    const { agent: s1 } = await signupAndGetAgent(app, {
      name: 'Alice',
      email: 'alice@campus.edu',
      password: 'Password123',
    });
    const { agent: s2 } = await signupAndGetAgent(app, {
      name: 'Bob',
      email: 'bob@campus.edu',
      password: 'Password123',
    });

    const ev1 = (
      await org
        .post('/api/events')
        .set('X-Requested-With', 'campuspass')
        .send(eventPayload('Event One'))
    ).body.event;
    const ev2 = (
      await org
        .post('/api/events')
        .set('X-Requested-With', 'campuspass')
        .send(eventPayload('Event Two'))
    ).body.event;

    const reg1 = (
      await s1.post(`/api/events/${ev1._id}/register`).set('X-Requested-With', 'campuspass')
    ).body.registration;
    const reg2 = (
      await s2.post(`/api/events/${ev1._id}/register`).set('X-Requested-With', 'campuspass')
    ).body.registration;

    // Unknown code
    const unknown = await org
      .post('/api/organizer/checkin')
      .set('X-Requested-With', 'campuspass')
      .send({ code: 'ZZZZZZZZZZ' });
    assert.equal(unknown.status, 404);
    assert.equal(unknown.body.error.code, 'UNKNOWN_CODE');

    // Wrong event
    const wrongEvent = await org
      .post('/api/organizer/checkin')
      .set('X-Requested-With', 'campuspass')
      .send({ code: reg1.ticketCode, eventId: ev2._id });
    assert.equal(wrongEvent.status, 400);
    assert.equal(wrongEvent.body.error.code, 'WRONG_EVENT');

    // Valid check-in
    const ok = await org
      .post('/api/organizer/checkin')
      .set('X-Requested-With', 'campuspass')
      .send({ code: reg1.ticketCode, eventId: ev1._id });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.registration.attendee.name, 'Alice');

    // Already checked in
    const dup = await org
      .post('/api/organizer/checkin')
      .set('X-Requested-With', 'campuspass')
      .send({ code: reg1.ticketCode });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, 'ALREADY_CHECKED_IN');

    // Cancelled ticket
    await s2.delete(`/api/registrations/${reg2._id}`).set('X-Requested-With', 'campuspass');
    const cancelled = await org
      .post('/api/organizer/checkin')
      .set('X-Requested-With', 'campuspass')
      .send({ code: reg2.ticketCode });
    assert.equal(cancelled.status, 400);
    assert.equal(cancelled.body.error.code, 'TICKET_CANCELLED');

    // Organizer events summary reflects checkedInCount
    const orgEvents = await org.get('/api/organizer/events');
    assert.equal(orgEvents.status, 200);
    const foundEv1 = orgEvents.body.events.find((e) => e._id === ev1._id);
    assert.equal(foundEv1.checkedInCount, 1);
  });

  it('exports CSV with formula injection protection and enforces ownership', async () => {
    const { agent: org1 } = await signupAndGetAgent(app, {
      name: 'Org 1',
      email: 'org@campus.edu',
      password: 'Password123',
    });
    const { agent: org2 } = await signupAndGetAgent(app, {
      name: 'Org 2',
      email: 'org2@campus.edu',
      password: 'Password123',
    });
    const { agent: evilStudent } = await signupAndGetAgent(app, {
      name: '=CMD("calc")',
      email: 'evil@campus.edu',
      password: 'Password123',
    });

    const ev = (
      await org1
        .post('/api/events')
        .set('X-Requested-With', 'campuspass')
        .send(eventPayload('CSV Test Event'))
    ).body.event;

    await evilStudent
      .post(`/api/events/${ev._id}/register`)
      .set('X-Requested-With', 'campuspass');

    // Another organizer gets 404
    const forbiddenExport = await org2.get(`/api/organizer/events/${ev._id}/export.csv`);
    assert.equal(forbiddenExport.status, 404);

    const csvRes = await org1.get(`/api/organizer/events/${ev._id}/export.csv`);
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers['content-type'], /text\/csv/);
    assert.match(csvRes.text, /'=CMD\(""calc""\)/);
  });
});
