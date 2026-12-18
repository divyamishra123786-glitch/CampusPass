const express = require('express');
const QRCode = require('qrcode');
const { Event } = require('../models/Event');
const { Registration } = require('../models/Registration');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { idParamSchema } = require('../schemas/event');
const { generateTicketCode } = require('../utils/ticketCode');
const { AppError } = require('../utils/errors');

async function createUniqueTicketCode() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateTicketCode();
    const exists = await Registration.exists({ ticketCode: code });
    if (!exists) return code;
  }
  throw new AppError(500, 'TICKET_GENERATION_FAILED', 'Could not generate a unique ticket code');
}

function createRegistrationsRouter() {
  const router = express.Router();

  // Register for an event (race-safe atomic seat check)
  router.post(
    '/events/:id/register',
    requireAuth,
    validate({ params: idParamSchema }),
    async (req, res, next) => {
      const eventId = req.params.id;
      const userId = req.user._id;

      try {
        // Fast pre-check for active duplicate registration
        const existingActive = await Registration.findOne({
          event: eventId,
          user: userId,
          status: 'active',
        });
        if (existingActive) {
          return next(
            new AppError(409, 'ALREADY_REGISTERED', 'You already have a ticket for this event')
          );
        }

        const now = new Date();
        // Atomic seat reservation: only succeeds if published, not ended, and registeredCount < capacity
        const reservedEvent = await Event.findOneAndUpdate(
          {
            _id: eventId,
            published: true,
            endsAt: { $gt: now },
            $expr: { $lt: ['$registeredCount', '$capacity'] },
          },
          { $inc: { registeredCount: 1 } },
          { new: true }
        );

        if (!reservedEvent) {
          const event = await Event.findById(eventId);
          if (!event || !event.published) {
            return next(new AppError(404, 'EVENT_NOT_FOUND', 'Event not found'));
          }
          if (event.endsAt <= now) {
            return next(
              new AppError(400, 'EVENT_ENDED', 'Registration is closed because this event has ended')
            );
          }
          return next(new AppError(409, 'EVENT_FULL', 'This event is at full capacity'));
        }

        try {
          const ticketCode = await createUniqueTicketCode();

          // Reactivate cancelled registration if one exists, otherwise create new
          const reactivated = await Registration.findOneAndUpdate(
            { event: eventId, user: userId, status: 'cancelled' },
            {
              $set: {
                status: 'active',
                ticketCode,
                checkedInAt: null,
              },
            },
            { new: true }
          );

          const registration =
            reactivated ||
            (await Registration.create({
              event: eventId,
              user: userId,
              ticketCode,
              status: 'active',
            }));

          await registration.populate('event');

          return res.status(201).json({ registration: registration.toJSON() });
        } catch (innerErr) {
          // Roll back atomic seat increment on duplicate registration or creation failure
          await Event.updateOne(
            { _id: eventId, registeredCount: { $gt: 0 } },
            { $inc: { registeredCount: -1 } }
          );

          if (innerErr && innerErr.code === 11000) {
            return next(
              new AppError(409, 'ALREADY_REGISTERED', 'You already have a ticket for this event')
            );
          }
          return next(innerErr);
        }
      } catch (err) {
        return next(err);
      }
    }
  );

  // Cancel own registration and atomically free a seat
  router.delete(
    '/registrations/:id',
    requireAuth,
    validate({ params: idParamSchema }),
    async (req, res, next) => {
      try {
        const registration = await Registration.findOneAndUpdate(
          {
            _id: req.params.id,
            user: req.user._id,
            status: 'active',
          },
          { $set: { status: 'cancelled' } },
          { new: true }
        );

        if (!registration) {
          const existing = await Registration.findOne({
            _id: req.params.id,
            user: req.user._id,
          });
          if (existing && existing.status === 'cancelled') {
            return next(
              new AppError(400, 'ALREADY_CANCELLED', 'This ticket has already been cancelled')
            );
          }
          return next(new AppError(404, 'REGISTRATION_NOT_FOUND', 'Ticket not found'));
        }

        await Event.updateOne(
          { _id: registration.event, registeredCount: { $gt: 0 } },
          { $inc: { registeredCount: -1 } }
        );

        return res.status(200).json({ ok: true, registration: registration.toJSON() });
      } catch (err) {
        return next(err);
      }
    }
  );

  // List current user's tickets with event info
  router.get('/me/registrations', requireAuth, async (req, res, next) => {
    try {
      const registrations = await Registration.find({
        user: req.user._id,
        status: 'active',
      })
        .populate('event')
        .sort({ createdAt: -1 });

      // Filter out any orphaned registrations whose event was deleted
      const valid = registrations
        .filter((r) => Boolean(r.event))
        .map((r) => r.toJSON());

      return res.status(200).json({ registrations: valid });
    } catch (err) {
      return next(err);
    }
  });

  // Owner-only SVG QR code containing the ticket code
  router.get(
    '/registrations/:id/qr',
    requireAuth,
    validate({ params: idParamSchema }),
    async (req, res, next) => {
      try {
        const registration = await Registration.findOne({
          _id: req.params.id,
          user: req.user._id,
        });

        if (!registration) {
          return next(new AppError(404, 'REGISTRATION_NOT_FOUND', 'Ticket not found'));
        }

        if (registration.status !== 'active') {
          return next(new AppError(400, 'TICKET_CANCELLED', 'Cancelled tickets do not have a QR code'));
        }

        const svg = await QRCode.toString(registration.ticketCode, {
          type: 'svg',
          margin: 1,
          width: 180,
          color: {
            dark: '#2a1b3d',
            light: '#fff1d6',
          },
        });

        res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
        res.setHeader('Cache-Control', 'private, no-store');
        return res.status(200).send(svg);
      } catch (err) {
        return next(err);
      }
    }
  );

  return router;
}

module.exports = { createRegistrationsRouter };
