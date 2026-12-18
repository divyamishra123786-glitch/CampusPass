const { z } = require('zod');
const { EVENT_CATEGORIES, EVENT_ACCENTS } = require('../models/Event');
const { objectIdSchema } = require('../middleware/validate');

const idParamSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();

const isoDateSchema = z
  .string({ required_error: 'Date is required' })
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Invalid date format',
  })
  .transform((val) => new Date(val));

const createEventSchema = z
  .object({
    title: z
      .string({ required_error: 'Title is required' })
      .trim()
      .min(3, 'Title must be at least 3 characters')
      .max(100, 'Title must be at most 100 characters'),
    description: z
      .string({ required_error: 'Description is required' })
      .trim()
      .min(1, 'Description is required')
      .max(2000, 'Description must be at most 2000 characters'),
    category: z.enum(EVENT_CATEGORIES, {
      errorMap: () => ({ message: 'Invalid event category' }),
    }),
    venue: z
      .string({ required_error: 'Venue is required' })
      .trim()
      .min(2, 'Venue must be at least 2 characters')
      .max(120, 'Venue must be at most 120 characters'),
    startsAt: isoDateSchema,
    endsAt: isoDateSchema,
    capacity: z
      .number({ required_error: 'Capacity is required', invalid_type_error: 'Capacity must be a number' })
      .int('Capacity must be a whole number')
      .min(1, 'Capacity must be at least 1')
      .max(5000, 'Capacity must be at most 5000'),
    accent: z
      .enum(EVENT_ACCENTS, {
        errorMap: () => ({ message: 'Invalid accent color' }),
      })
      .optional()
      .default(EVENT_ACCENTS[0]),
    published: z.boolean().optional().default(true),
  })
  .strict()
  .refine((data) => data.endsAt > data.startsAt, {
    message: 'End time must be after start time',
    path: ['endsAt'],
  });

const updateEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Title must be at least 3 characters')
      .max(100, 'Title must be at most 100 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .min(1, 'Description is required')
      .max(2000, 'Description must be at most 2000 characters')
      .optional(),
    category: z
      .enum(EVENT_CATEGORIES, {
        errorMap: () => ({ message: 'Invalid event category' }),
      })
      .optional(),
    venue: z
      .string()
      .trim()
      .min(2, 'Venue must be at least 2 characters')
      .max(120, 'Venue must be at most 120 characters')
      .optional(),
    startsAt: isoDateSchema.optional(),
    endsAt: isoDateSchema.optional(),
    capacity: z
      .number({ invalid_type_error: 'Capacity must be a number' })
      .int('Capacity must be a whole number')
      .min(1, 'Capacity must be at least 1')
      .max(5000, 'Capacity must be at most 5000')
      .optional(),
    accent: z
      .enum(EVENT_ACCENTS, {
        errorMap: () => ({ message: 'Invalid accent color' }),
      })
      .optional(),
    published: z.boolean().optional(),
  })
  .strict();

const listEventsQuerySchema = z
  .object({
    q: z.string().trim().max(100, 'Search query too long').optional(),
    category: z.enum(EVENT_CATEGORIES).optional(),
    when: z.enum(['upcoming', 'past', 'all']).optional().default('upcoming'),
    page: z.coerce.number().int().min(1).max(1000).optional().default(1),
    limit: z.coerce.number().int().min(1).max(50).optional().default(12),
  })
  .strict();

module.exports = {
  idParamSchema,
  createEventSchema,
  updateEventSchema,
  listEventsQuerySchema,
};
