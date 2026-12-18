const { z } = require('zod');

const signupSchema = z
  .object({
    name: z
      .string({ required_error: 'Name is required' })
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(80, 'Name must be at most 80 characters'),
    email: z
      .string({ required_error: 'Email is required' })
      .trim()
      .email('Please enter a valid email address')
      .max(254, 'Email is too long')
      .transform((v) => v.toLowerCase()),
    password: z
      .string({ required_error: 'Password is required' })
      .min(10, 'Password must be at least 10 characters')
      .max(128, 'Password must be at most 128 characters')
      .regex(/[A-Za-z]/, 'Password must contain at least one letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
  })
  .strict();

const loginSchema = z
  .object({
    email: z
      .string({ required_error: 'Email is required' })
      .trim()
      .email('Please enter a valid email address')
      .max(254, 'Email is too long')
      .transform((v) => v.toLowerCase()),
    password: z
      .string({ required_error: 'Password is required' })
      .min(1, 'Password is required')
      .max(128, 'Password is too long'),
  })
  .strict();

module.exports = {
  signupSchema,
  loginSchema,
};
