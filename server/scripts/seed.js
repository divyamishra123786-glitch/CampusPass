const { getConfig } = require('../src/config');
const { connectDB, disconnectDB } = require('../src/db');
const { User } = require('../src/models/User');
const { Event, EVENT_ACCENTS } = require('../src/models/Event');
const { Registration } = require('../src/models/Registration');
const { generateTicketCode } = require('../src/utils/ticketCode');

const DEMO_ORGANIZER = {
  name: 'Maya Lin',
  email: 'organizer@campus.edu',
  password: 'CampusPass123!',
  role: 'organizer',
};

const DEMO_STUDENT = {
  name: 'Alex Rivera',
  email: 'student@campus.edu',
  password: 'StudentPass123!',
  role: 'student',
};

function daysFromNow(days, hour = 18, minute = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(hour, minute, 0, 0);
  return d;
}

function buildSampleEvents(organizerId) {
  return [
    {
      title: 'Midnight Hackathon: Build for Campus',
      description:
        'A 12-hour sprint where teams prototype tools that make student life smoother. Mentors from the CS department, late-night espresso, and live demos at dawn.',
      category: 'Tech',
      venue: 'Engineering Atrium, Hall B',
      startsAt: daysFromNow(2, 18, 0),
      endsAt: daysFromNow(3, 6, 0),
      capacity: 120,
      accent: EVENT_ACCENTS[0],
      published: true,
      createdBy: organizerId,
    },
    {
      title: 'Lantern & Acoustic Night',
      description:
        'Student songwriters, string quartets, and spoken-word sets under string lights on the South Lawn. Bring a blanket and a mug for spiced cider.',
      category: 'Cultural',
      venue: 'South Lawn Amphitheater',
      startsAt: daysFromNow(4, 19, 30),
      endsAt: daysFromNow(4, 22, 30),
      capacity: 200,
      accent: EVENT_ACCENTS[1],
      published: true,
      createdBy: organizerId,
    },
    {
      title: 'Practical Web Security Workshop',
      description:
        'Hands-on session covering CSRF, rate limiting, safe MongoDB queries, and cookie-based sessions. Bring your laptop with Node 18+ installed.',
      category: 'Workshop',
      venue: 'Innovation Lab 204',
      startsAt: daysFromNow(5, 15, 0),
      endsAt: daysFromNow(5, 17, 30),
      capacity: 45,
      accent: EVENT_ACCENTS[2],
      published: true,
      createdBy: organizerId,
    },
    {
      title: 'Varsity Twilight 5K Run',
      description:
        'Open-pace evening run looping through the botanical trail and main quad. Finisher wristbands and hydration stations along the route.',
      category: 'Sports',
      venue: 'Memorial Track Gate',
      startsAt: daysFromNow(7, 17, 30),
      endsAt: daysFromNow(7, 19, 30),
      capacity: 150,
      accent: EVENT_ACCENTS[3],
      published: true,
      createdBy: organizerId,
    },
    {
      title: 'Designing Interfaces That Feel Human',
      description:
        'A candid talk on typography, motion restraint, and building software with character instead of generic templates. Followed by Q&A.',
      category: 'Talk',
      venue: 'Fine Arts Auditorium',
      startsAt: daysFromNow(9, 16, 0),
      endsAt: daysFromNow(9, 17, 30),
      capacity: 180,
      accent: EVENT_ACCENTS[4],
      published: true,
      createdBy: organizerId,
    },
    {
      title: 'Analog Film & Zine Print Fair',
      description:
        'Browse student-printed risograph zines, darkroom photography, and cassette releases. Swap tables and live screen-printing demos.',
      category: 'Cultural',
      venue: 'Student Union Gallery',
      startsAt: daysFromNow(11, 12, 0),
      endsAt: daysFromNow(11, 17, 0),
      capacity: 90,
      accent: EVENT_ACCENTS[1],
      published: true,
      createdBy: organizerId,
    },
    {
      title: 'Intro to Climbing & Bouldering',
      description:
        'Beginner-friendly clinic with certified student instructors. Rental shoes and chalk bags provided at check-in.',
      category: 'Sports',
      venue: 'Recreation Center Wall',
      startsAt: daysFromNow(14, 14, 0),
      endsAt: daysFromNow(14, 16, 30),
      capacity: 24,
      accent: EVENT_ACCENTS[5],
      published: true,
      createdBy: organizerId,
    },
    {
      title: 'Campus Radio Open Deck Session',
      description:
        'Sign up for a 20-minute vinyl or digital set at the student station lounge. Listeners welcome all evening.',
      category: 'Other',
      venue: 'KCPA Studio Lounge',
      startsAt: daysFromNow(16, 20, 0),
      endsAt: daysFromNow(16, 23, 0),
      capacity: 60,
      accent: EVENT_ACCENTS[0],
      published: true,
      createdBy: organizerId,
    },
  ];
}

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    console.error('Refusing to run seed script in production (NODE_ENV=production).');
    process.exit(1);
  }

  let config;
  try {
    config = getConfig({ requireDb: true });
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  try {
    await connectDB(config.mongoUri);

    let organizer = await User.findOne({ email: DEMO_ORGANIZER.email });
    if (!organizer) {
      const passwordHash = await User.hashPassword(DEMO_ORGANIZER.password);
      organizer = await User.create({
        name: DEMO_ORGANIZER.name,
        email: DEMO_ORGANIZER.email,
        passwordHash,
        role: 'organizer',
      });
    }

    let student = await User.findOne({ email: DEMO_STUDENT.email });
    if (!student) {
      const passwordHash = await User.hashPassword(DEMO_STUDENT.password);
      student = await User.create({
        name: DEMO_STUDENT.name,
        email: DEMO_STUDENT.email,
        passwordHash,
        role: 'student',
      });
    }

    const existingCount = await Event.countDocuments({ createdBy: organizer._id });
    if (existingCount === 0) {
      const sampleEvents = buildSampleEvents(organizer._id);
      const createdEvents = await Event.insertMany(sampleEvents);

      // Give the demo student one active ticket so My Tickets is populated on first login
      const firstEvent = createdEvents[0];
      await Event.updateOne({ _id: firstEvent._id }, { $inc: { registeredCount: 1 } });
      await Registration.create({
        event: firstEvent._id,
        user: student._id,
        ticketCode: generateTicketCode(),
        status: 'active',
      });
      console.log(`Seeded ${createdEvents.length} upcoming events.`);
    } else {
      console.log(`Skipping event creation: organizer already has ${existingCount} events.`);
    }

    console.log('\nDemo Accounts:');
    console.log(`  Organizer: ${DEMO_ORGANIZER.email} / ${DEMO_ORGANIZER.password}`);
    console.log(`  Student:   ${DEMO_STUDENT.email} / ${DEMO_STUDENT.password}\n`);
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

seed();
