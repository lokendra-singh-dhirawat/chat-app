import { z } from 'zod';
import { sanitizeUsername } from '../../utils/sanitize';

export const usernameSchema = z
  .string({ required_error: 'Username is required' })
  .transform((val) => sanitizeUsername(val))
  .refine((val) => val.length >= 2, {
    message: 'Username must be at least 2 characters long',
  })
  .refine((val) => val.length <= 32, {
    message: 'Username must be at most 32 characters long',
  })
  .refine((val) => /^[a-zA-Z0-9 _.-]+$/.test(val), {
    message:
      'Username may only contain letters, numbers, spaces, underscores, hyphens, and periods',
  });

export const joinUserRequestSchema = z.object({
  body: z.object({
    username: usernameSchema,
  }),
});

export const updateUserRequestSchema = z.object({
  params: z.object({
    userId: z.string().uuid('Invalid user ID format'),
  }),
  body: z.object({
    username: usernameSchema,
  }),
});
