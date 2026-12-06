import { Router } from 'express';
import { AuthenticatedRequest, requireAuth } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validation.middleware';
import { getSocketServer } from '../../sockets';
import { SOCKET_EVENTS } from '../../sockets/events';
import { sendSuccess } from '../../utils/response';
import {
  deleteMessageRequestSchema,
  editMessageRequestSchema,
} from './message.schema';
import { messageService } from './message.service';

export const messageRouter = Router();

messageRouter.patch(
  '/:messageId',
  requireAuth,
  validateRequest(editMessageRequestSchema),
  (req: AuthenticatedRequest, res) => {
    const { messageId } = req.params as { messageId: string };
    const { content } = req.body as { content: string };

    const message = messageService.editMessage(req.user!.id, messageId, content);

    const io = getSocketServer();
    if (io) {
      io.to(message.roomCode).emit(SOCKET_EVENTS.SERVER.MESSAGE_UPDATED, {
        message,
      });
    }

    sendSuccess(res, { message }, 'Message updated successfully');
  }
);

messageRouter.delete(
  '/:messageId',
  requireAuth,
  validateRequest(deleteMessageRequestSchema),
  (req: AuthenticatedRequest, res) => {
    const { messageId } = req.params as { messageId: string };

    const result = messageService.deleteMessage(req.user!.id, messageId);

    const io = getSocketServer();
    if (io) {
      io.to(result.roomCode).emit(SOCKET_EVENTS.SERVER.MESSAGE_DELETED, {
        messageId: result.messageId,
        roomCode: result.roomCode,
        roomId: result.roomId,
      });
    }

    sendSuccess(res, result, 'Message deleted successfully');
  }
);
