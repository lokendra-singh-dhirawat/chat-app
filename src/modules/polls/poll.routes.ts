import { Router } from 'express';
import { AuthenticatedRequest, requireAuth } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validation.middleware';
import { getSocketServer } from '../../sockets';
import { SOCKET_EVENTS } from '../../sockets/events';
import { sendSuccess } from '../../utils/response';
import { getPollRequestSchema, votePollRequestSchema } from './poll.schema';
import { pollService } from './poll.service';

export const pollRouter = Router();

pollRouter.get(
  '/:pollId',
  requireAuth,
  validateRequest(getPollRequestSchema),
  (req: AuthenticatedRequest, res) => {
    const { pollId } = req.params as { pollId: string };
    const poll = pollService.getPoll(req.user!.id, pollId);
    sendSuccess(res, { poll }, 'Poll retrieved successfully');
  }
);

pollRouter.post(
  '/:pollId/vote',
  requireAuth,
  validateRequest(votePollRequestSchema),
  (req: AuthenticatedRequest, res) => {
    const { pollId } = req.params as { pollId: string };
    const { optionId } = req.body as { optionId: string };

    const poll = pollService.vote(req.user!.id, pollId, optionId);

    const io = getSocketServer();
    if (io) {
      io.to(poll.roomCode).emit(SOCKET_EVENTS.SERVER.POLL_UPDATED, { poll });
    }

    sendSuccess(res, { poll }, 'Vote recorded successfully');
  }
);
