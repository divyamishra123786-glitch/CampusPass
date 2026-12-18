const { z } = require('zod');
const { AppError } = require('../utils/errors');

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

/**
 * Validate req.body, req.query, and/or req.params against Zod schemas.
 * Rejects unexpected keys (.strict()) and operator objects where strings are expected.
 */
function validate({ body, query, params } = {}) {
  return (req, _res, next) => {
    try {
      if (params) {
        const parsed = params.safeParse(req.params);
        if (!parsed.success) {
          return next(
            new AppError(400, 'VALIDATION_ERROR', formatZodError(parsed.error))
          );
        }
        req.params = parsed.data;
      }

      if (query) {
        const parsed = query.safeParse(req.query);
        if (!parsed.success) {
          return next(
            new AppError(400, 'VALIDATION_ERROR', formatZodError(parsed.error))
          );
        }
        req.query = parsed.data;
      }

      if (body) {
        const parsed = body.safeParse(req.body);
        if (!parsed.success) {
          return next(
            new AppError(400, 'VALIDATION_ERROR', formatZodError(parsed.error))
          );
        }
        req.body = parsed.data;
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

function formatZodError(zodError) {
  const first = zodError.errors[0];
  if (!first) return 'Invalid request data';
  const path = first.path.length ? `${first.path.join('.')}: ` : '';
  return `${path}${first.message}`;
}

module.exports = {
  validate,
  objectIdSchema,
};
