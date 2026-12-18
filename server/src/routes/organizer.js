const express = require('express');
const { Event } = require('../models/Event');
const { Registration } = require('../models/Registration');
const { validate } = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { idParamSchema } = require('../schemas/event');
const { checkinSchema } = require('../schemas/organizer');
const { toCsv } = require('../utils/csv');
const { AppError } = require('../utils/errors');

function createOrganizerRouter() {
  const router = express.Router();

  router.use(requireAuth, requireRole('organizer'));

  // List organizer's own events with registeredCount and checkedInCount
  router.get('/events', async (req, res, next) => {
    try {
      const events = await Event.find({ createdBy: req.user._id }).sort({ startsAt: 1 });
      const eventIds = events.map((e) => e._id);

      const checkedInAgg = await Registration.aggregate([
        {
          $match: {
            event: { $in: eventIds },
            status: 'active',
            checkedInAt: { $ne: null },
          },
        },
        {
          $group: {
            _id: '$event',
            count: { $sum: 1 },
          },
        },
      ]);

      const checkedInMap = new Map(
        checkedInAgg.map((row) => [row._id.toString(), row.count])
      );

      const enriched = events.map((ev) => {
        const json = ev.toJSON();
        const checkedInCount = checkedInMap.get(ev._id.toString()) || 0;
        return {
          ...json,
          checkedInCount,
          checkedIn: checkedInCount,
        };
      });

      return res.status(200).json({ events: enriched });
    } catch (err) {
      return next(err);
    }
  });

  // List registrations for an event owned by the organizer
  router.get(
    '/events/:id/registrations',
    validate({ params: idParamSchema }),
    async (req, res, next) => {
      try {
        const event = await Event.findOne({
          _id: req.params.id,
          createdBy: req.user._id,
        });
        if (!event) {
          return next(new AppError(404, 'EVENT_NOT_FOUND', 'Event not found'));
        }

        const registrations = await Registration.find({
          event: event._id,
          status: 'active',
        })
          .populate('user', 'name email')
          .sort({ createdAt: -1 });

        const attendees = registrations.map((reg) => ({
          _id: reg._id,
          ticketCode: reg.ticketCode,
          status: reg.status,
          checkedInAt: reg.checkedInAt,
          createdAt: reg.createdAt,
          name: reg.user ? reg.user.name : 'Unknown',
          email: reg.user ? reg.user.email : '',
        }));

        return res.status(200).json({
          event: event.toJSON(),
          registrations: attendees,
        });
      } catch (err) {
        return next(err);
      }
    }
  );

  // Check in an attendee by ticket code
  router.post('/checkin', validate({ body: checkinSchema }), async (req, res, next) => {
    try {
      const { code, eventId } = req.body;

      // Verify ownership if eventId filter is provided
      if (eventId) {
        const ownedEvent = await Event.findOne({
          _id: eventId,
          createdBy: req.user._id,
        });
        if (!ownedEvent) {
          return next(new AppError(404, 'EVENT_NOT_FOUND', 'Event not found'));
        }
      }

      const registration = await Registration.findOne({ ticketCode: code })
        .populate('event')
        .populate('user', 'name email');

      if (!registration || !registration.event) {
        return next(new AppError(404, 'UNKNOWN_CODE', 'Ticket code not found'));
      }

      // Return 404 if ticket belongs to another organizer's event
      if (!registration.event.createdBy.equals(req.user._id)) {
        return next(new AppError(404, 'UNKNOWN_CODE', 'Ticket code not found'));
      }

      if (eventId && registration.event._id.toString() !== eventId) {
        return next(
          new AppError(
            400,
            'WRONG_EVENT',
            `This ticket is for "${registration.event.title}", not the selected event`
          )
        );
      }

      if (registration.status === 'cancelled') {
        return next(
          new AppError(400, 'TICKET_CANCELLED', 'This ticket has been cancelled')
        );
      }

      if (registration.checkedInAt) {
        return next(
          new AppError(
            409,
            'ALREADY_CHECKED_IN',
            `Already checked in at ${registration.checkedInAt.toISOString()}`
          )
        );
      }

      const now = new Date();
      const updated = await Registration.findOneAndUpdate(
        {
          _id: registration._id,
          status: 'active',
          checkedInAt: null,
        },
        { $set: { checkedInAt: now } },
        { new: true }
      );

      if (!updated) {
        return next(
          new AppError(409, 'ALREADY_CHECKED_IN', 'This ticket has already been checked in')
        );
      }

      return res.status(200).json({
        registration: {
          _id: updated._id,
          ticketCode: updated.ticketCode,
          checkedInAt: updated.checkedInAt,
          attendee: {
            name: registration.user ? registration.user.name : 'Attendee',
            email: registration.user ? registration.user.email : '',
          },
          event: {
            _id: registration.event._id,
            title: registration.event.title,
          },
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  // Export event attendance as CSV with formula-injection protection
  router.get(
    '/events/:id/export.csv',
    validate({ params: idParamSchema }),
    async (req, res, next) => {
      try {
        const event = await Event.findOne({
          _id: req.params.id,
          createdBy: req.user._id,
        });
        if (!event) {
          return next(new AppError(404, 'EVENT_NOT_FOUND', 'Event not found'));
        }

        const registrations = await Registration.find({
          event: event._id,
          status: 'active',
        })
          .populate('user', 'name email')
          .sort({ createdAt: 1 });

        const rows = [
          ['Name', 'Email', 'Ticket Code', 'Status', 'Checked In At', 'Registered At'],
          ...registrations.map((reg) => [
            reg.user ? reg.user.name : 'Unknown',
            reg.user ? reg.user.email : '',
            reg.ticketCode,
            reg.checkedInAt ? 'Checked In' : 'Registered',
            reg.checkedInAt ? reg.checkedInAt.toISOString() : '',
            reg.createdAt ? reg.createdAt.toISOString() : '',
          ]),
        ];

        const csv = toCsv(rows);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="attendance-${event._id.toString()}.csv"`
        );
        return res.status(200).send(csv);
      } catch (err) {
        return next(err);
      }
    }
  );

  return router;
}

module.exports = { createOrganizerRouter };
