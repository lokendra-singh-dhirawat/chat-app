import { z } from 'zod';
import { sanitizeText } from '../../utils/sanitize';

export const messageContentSchema = z
  .string({ required_error: 'Message content is required' })
  .transform((val) => sanitizeText(val, true))
  .refine((val) => val.length >= 1, {
    message: 'Message content cannot be empty',
  })
  .refine((val) => val.length <= 2000, {
    message: 'Message content must be at most 2000 characters long',
  });

export const emojiSchema = z
  .string({ required_error: 'Emoji is required' })
  .transform((val) => sanitizeText(val))
  .refine((val) => val.length >= 1 && val.length <= 16, {
    message: 'Emoji must be between 1 and 16 characters',
  });

export const editMessageRequestSchema = z.object({
  params: z.object({
    messageId: z.string().uuid('Invalid message ID format'),
  }),
  body: z.object({
    content: messageContentSchema,
  }),
});

export const deleteMessageRequestSchema = z.object({
  params: z.object({
    messageId: z.string().uuid('Invalid message ID format'),
  }),
});
