import { z } from 'zod';
import { roomCodeSchema } from '../rooms/room.schema';

export const gameStartPayloadSchema = z.object({
  roomCode: roomCodeSchema,
  gameType: z.enum(['truth_or_dare', 'trivia']),
  totalRounds: z.number().int().min(1).max(10).optional(),
});

export const gameActionPayloadSchema = z.object({
  roomCode: roomCodeSchema,
  gameId: z.string().uuid('Invalid game ID format').optional(),
  action: z.enum(['choose', 'complete', 'skip', 'answer', 'next', 'end']),
  choice: z.enum(['truth', 'dare']).optional(),
  optionIndex: z.number().int().min(0).max(3).optional(),
});
