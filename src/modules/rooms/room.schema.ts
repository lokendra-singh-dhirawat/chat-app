import { z } from 'zod';
import { normalizeRoomCode } from '../../utils/generateRoomCode';
import { sanitizeText } from '../../utils/sanitize';

export const roomCodeSchema = z
  .string({ required_error: 'Room code is required' })
  .transform((val) => normalizeRoomCode(val))
  .refine((val) => /^[A-Z0-9]{6}$/.test(val), {
    message: 'Room code must be a 6-character alphanumeric code',
  });

export const roomNameSchema = z
  .string({ required_error: 'Room name is required' })
  .transform((val) => sanitizeText(val))
  .refine((val) => val.length >= 2, {
    message: 'Room name must be at least 2 characters long',
  })
  .refine((val) => val.length <= 64, {
    message: 'Room name must be at most 64 characters long',
  });

export const roomDescriptionSchema = z
  .string()
  .transform((val) => sanitizeText(val))
  .refine((val) => val.length <= 200, {
    message: 'Room description must be at most 200 characters long',
  })
  .optional();

export const createRoomRequestSchema = z.object({
  body: z.object({
    name: roomNameSchema,
    description: roomDescriptionSchema,
  }),
});

export const joinRoomRequestSchema = z.object({
  body: z.object({
    roomCode: roomCodeSchema,
  }),
});

export const roomCodeParamSchema = z.object({
  params: z.object({
    roomCode: roomCodeSchema,
  }),
});

export const roomMessagesQuerySchema = z.object({
  params: z.object({
    roomCode: roomCodeSchema,
  }),
  query: z.object({
    limit: z
      .string()
      .optional()
      .transform((val) => (val ? Number(val) : 50))
      .refine((val) => Number.isInteger(val) && val >= 1 && val <= 200, {
        message: 'limit must be an integer between 1 and 200',
      }),
    before: z.string().uuid('before must be a valid message ID').optional(),
  }),
});

export const removeMemberRequestSchema = z.object({
  params: z.object({
    roomCode: roomCodeSchema,
    userId: z.string().uuid('Invalid user ID format'),
  }),
});
