import { z } from 'zod';
import { sanitizeText } from '../../utils/sanitize';
import { roomCodeSchema } from '../rooms/room.schema';

export const pollQuestionSchema = z
  .string({ required_error: 'Poll question is required' })
  .transform((val) => sanitizeText(val))
  .refine((val) => val.length >= 3, {
    message: 'Poll question must be at least 3 characters long',
  })
  .refine((val) => val.length <= 200, {
    message: 'Poll question must be at most 200 characters long',
  });

export const pollOptionsSchema = z
  .array(
    z
      .string()
      .transform((val) => sanitizeText(val))
      .refine((val) => val.length >= 1 && val.length <= 100, {
        message: 'Each poll option must be between 1 and 100 characters',
      })
  )
  .min(2, 'A poll must have at least 2 options')
  .max(10, 'A poll can have at most 10 options')
  .refine(
    (opts) => {
      const normalized = opts.map((o) => o.toLowerCase());
      return new Set(normalized).size === normalized.length;
    },
    { message: 'Poll options must be unique' }
  );

export const createPollRequestSchema = z.object({
  params: z.object({
    roomCode: roomCodeSchema,
  }),
  body: z.object({
    question: pollQuestionSchema,
    options: pollOptionsSchema,
  }),
});

export const votePollRequestSchema = z.object({
  params: z.object({
    pollId: z.string().uuid('Invalid poll ID format'),
  }),
  body: z.object({
    optionId: z.string().uuid('Invalid option ID format'),
  }),
});

export const getPollRequestSchema = z.object({
  params: z.object({
    pollId: z.string().uuid('Invalid poll ID format'),
  }),
});
