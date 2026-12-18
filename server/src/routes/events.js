const express = require('express');
const { Event } = require('../models/Event');
const { Registration } = require('../models/Registration');
const { validate } = require('../middleware/validate');
const { requireAuth, optionalAuth, requireRole } = require('../middleware/auth');
const {
  idParamSchema,
  createEventSchema,
  updateEventSchema,
  listEventsQuerySchema,
} = require('../schemas/event');
const { AppError } = require('../utils/errors');

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function createEventsRouter() {
  const router = express.Router();

  // Public: list published events with search, category, time filter & pagination
  router.get('/', validate({ query: listEventsQuerySchema }), async (req, res, next) => {
    try {
      const { q, category, when, page, limit } = req.query;
      const now = new Date();
      const filter = { published: true };

      if (when === 'upcoming') {
        filter.endsAt = { $gte: now };
      } else if (when === 'past') {
        filter.endsAt = { $lt: now };
      }

      if (category) {
        filter.category = category;
      }

      if (q) {
        const regex = new RegExp(escapeRegex(q), 'i');
        filter.$or = [{ title: regex }, { description: regex }, { venue: regex }];
      }

      const sortOrder = when === 'past' ? { startsAt: -1 } : { startsAt: 1 };
      const skip = (page - 1) * limit;

      const [events, total] = await Promise.all([
        Event.find(filter)
          .sort(sortOrder)
          .skip(skip)
          .limit(limit)
          .populate('createdBy', 'name'),
        Event.countDocuments(filter),
      ]);

      return res.status(200).json({
        events: events.map((e) => e.toJSON()),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  // Public if published; organizer owner can view drafts
  router.get(
    '/:id',
    optionalAuth,
    validate({ params: idParamSchema }),
    async (req, res, next) => {
      try {
        const event = await Event.findById(req.params.id).populate('createdBy', 'name');
        if (!event) {
          return next(new AppError(404, 'EVENT_NOT_FOUND', 'Event not found'));
        }

        const isOwner =
          req.user &&
          req.user.role === 'organizer' &&
          event.createdBy &&
          event.createdBy._id.equals(req.user._id);

        if (!event.published && !isOwner) {
          return next(new AppError(404, 'EVENT_NOT_FOUND', 'Event not found'));
        }

        return res.status(200).json({ event: event.toJSON() });
      } catch (err) {
        return next(err);
      }
    }
  );

  // Organizer only: create event
  router.post(
    '/',
    requireAuth,
    requireRole('organizer'),
    validate({ body: createEventSchema }),
    async (req, res, next) => {
      try {
        const event = await Event.create({
          ...req.body,
          createdBy: req.user._id,
          registeredCount: 0,
        });

        return res.status(201).json({ event: event.toJSON() });
      } catch (err) {
        return next(err);
      }
    }
  );

  // Organizer owner only: update event
  router.patch(
    '/:id',
    requireAuth,
    requireRole('organizer'),
    validate({ params: idParamSchema, body: updateEventSchema }),
    async (req, res, next) => {
      try {
        const event = await Event.findOne({
          _id: req.params.id,
          createdBy: req.user._id,
        });

        if (!event) {
          return next(new AppError(404, 'EVENT_NOT_FOUND', 'Event not found'));
        }

        const nextStartsAt = req.body.startsAt ?? event.startsAt;
        const nextEndsAt = req.body.endsAt ?? event.endsAt;
        if (nextEndsAt <= nextStartsAt) {
          return next(
            new AppError(400, 'VALIDATION_ERROR', 'End time must be after start time')
          );
        }

        if (
          req.body.capacity !== undefined &&
          req.body.capacity < event.registeredCount
        ) {
          return next(
            new AppError(
              400,
              'CAPACITY_TOO_LOW',
              `Capacity cannot be lower than current registrations (${event.registeredCount})`
            )
          );
        }

        Object.assign(event, req.body);
        await event.save();

        return res.status(200).json({ event: event.toJSON() });
      } catch (err) {
        return next(err);
      }
    }
  );

  // Organizer owner only: delete event
  router.delete(
    '/:id',
    requireAuth,
    requireRole('organizer'),
    validate({ params: idParamSchema }),
    async (req, res, next) => {
      try {
        const event = await Event.findOneAndDelete({
          _id: req.params.id,
          createdBy: req.user._id,
        });

        if (!event) {
          return next(new AppError(404, 'EVENT_NOT_FOUND', 'Event not found'));
        }

        await Registration.deleteMany({ event: event._id });

        return res.status(200).json({ ok: true });
      } catch (err) {
        return next(err);
      }
    }
  );

  return router;
}

module.exports = { createEventsRouter };
