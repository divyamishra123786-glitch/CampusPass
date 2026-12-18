const { z } = require('zod');
const { objectIdSchema } = require('../middleware/validate');

const checkinSchema = z
  .object({
    code: z
      .string({ required_error: 'Ticket code is required' })
      .trim()
      .min(1, 'Ticket code is required')
      .max(32, 'Ticket code is too long')
      .transform((val) => val.toUpperCase()),
    eventId: objectIdSchema.optional(),
  })
  .strict();

module.exports = { checkinSchema };
