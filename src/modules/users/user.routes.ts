import { Router } from 'express';
import { AuthenticatedRequest, requireAuth } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validation.middleware';
import { getSocketServer } from '../../sockets';
import { SOCKET_EVENTS } from '../../sockets/events';
import { sendSuccess } from '../../utils/response';
import { roomService } from '../rooms/room.service';
import { joinUserRequestSchema, updateUserRequestSchema } from './user.schema';
import { userService } from './user.service';

export const userRouter = Router();

userRouter.post(
  '/join',
  validateRequest(joinUserRequestSchema),
  (req, res) => {
    const { username } = req.body as { username: string };
    const result = userService.createUser(username);
    sendSuccess(res, result, 'User joined successfully', 201);
  }
);

userRouter.patch(
  '/:userId',
  requireAuth,
  validateRequest(updateUserRequestSchema),
  (req: AuthenticatedRequest, res) => {
    const { userId } = req.params as { userId: string };
    const { username } = req.body as { username: string };
    const { user, affectedRooms } = userService.updateUsername(
      req.user!.id,
      userId,
      username
    );

    const io = getSocketServer();
    if (io) {
      for (const roomCode of affectedRooms) {
        try {
          const membersPayload = roomService.getRoomMembers(roomCode);
          io.to(roomCode).emit(SOCKET_EVENTS.SERVER.ROOM_MEMBERS, membersPayload);
        } catch {
          // Room may have been cleaned up concurrently
        }
      }
    }

    sendSuccess(res, { user }, 'Username updated successfully');
  }
);
