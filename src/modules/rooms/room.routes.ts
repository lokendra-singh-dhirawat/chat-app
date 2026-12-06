import { Router } from 'express';
import { AuthenticatedRequest, requireAuth } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validation.middleware';
import { getSocketServer } from '../../sockets';
import { SOCKET_EVENTS } from '../../sockets/events';
import { sendSuccess } from '../../utils/response';
import { messageService } from '../messages/message.service';
import { createPollRequestSchema } from '../polls/poll.schema';
import { pollService } from '../polls/poll.service';
import { toPublicUser } from '../users/user.service';
import {
  createRoomRequestSchema,
  joinRoomRequestSchema,
  removeMemberRequestSchema,
  roomCodeParamSchema,
  roomMessagesQuerySchema,
} from './room.schema';
import { roomService } from './room.service';

export const roomRouter = Router();

roomRouter.post(
  '/',
  requireAuth,
  validateRequest(createRoomRequestSchema),
  (req: AuthenticatedRequest, res) => {
    const { name, description } = req.body as {
      name: string;
      description?: string;
    };
    const result = roomService.createRoom(req.user!.id, name, description);
    sendSuccess(res, result, 'Room created successfully', 201);
  }
);

roomRouter.post(
  '/join',
  requireAuth,
  validateRequest(joinRoomRequestSchema),
  (req: AuthenticatedRequest, res) => {
    const { roomCode } = req.body as { roomCode: string };
    const result = roomService.joinRoom(req.user!.id, roomCode);

    const io = getSocketServer();
    if (io && !result.alreadyMember) {
      io.to(result.room.code).emit(SOCKET_EVENTS.SERVER.USER_JOINED, {
        roomCode: result.room.code,
        user: toPublicUser(req.user!),
      });
      io.to(result.room.code).emit(
        SOCKET_EVENTS.SERVER.ROOM_MEMBERS,
        result.members
      );
    }

    sendSuccess(res, result, 'Joined room successfully');
  }
);

roomRouter.get(
  '/:roomCode',
  requireAuth,
  validateRequest(roomCodeParamSchema),
  (req: AuthenticatedRequest, res) => {
    const { roomCode } = req.params as { roomCode: string };
    const room = roomService.getRoomDetails(roomCode);
    sendSuccess(res, { room }, 'Room details retrieved successfully');
  }
);

roomRouter.get(
  '/:roomCode/members',
  requireAuth,
  validateRequest(roomCodeParamSchema),
  (req: AuthenticatedRequest, res) => {
    const { roomCode } = req.params as { roomCode: string };
    const room = roomService.getRoomOrThrow(roomCode);
    roomService.assertMember(room, req.user!.id);
    const members = roomService.getRoomMembers(room.code);
    sendSuccess(res, members, 'Room members retrieved successfully');
  }
);

roomRouter.get(
  '/:roomCode/messages',
  requireAuth,
  validateRequest(roomMessagesQuerySchema),
  (req: AuthenticatedRequest, res) => {
    const { roomCode } = req.params as { roomCode: string };
    const { limit, before } = req.query as unknown as {
      limit: number;
      before?: string;
    };
    const messages = messageService.getRoomMessages(
      req.user!.id,
      roomCode,
      limit,
      before
    );
    sendSuccess(res, { roomCode, messages }, 'Messages retrieved successfully');
  }
);

roomRouter.delete(
  '/:roomCode/members/:userId',
  requireAuth,
  validateRequest(removeMemberRequestSchema),
  (req: AuthenticatedRequest, res) => {
    const { roomCode, userId } = req.params as {
      roomCode: string;
      userId: string;
    };
    const result = roomService.removeMember(req.user!.id, roomCode, userId);

    const io = getSocketServer();
    if (io) {
      if (result.removedUserSocketId) {
        const targetSocket = io.sockets.sockets.get(result.removedUserSocketId);
        if (targetSocket) {
          targetSocket.leave(result.roomCode);
          targetSocket.emit(SOCKET_EVENTS.SERVER.ERROR, {
            code: 'REMOVED_FROM_ROOM',
            message: `You were removed from room ${result.roomCode} by the room admin`,
          });
        }
      }

      io.to(result.roomCode).emit(SOCKET_EVENTS.SERVER.USER_LEFT, {
        roomCode: result.roomCode,
        userId: result.removedUserId,
        username: result.removedUsername,
        reason: 'removed',
      });
      io.to(result.roomCode).emit(
        SOCKET_EVENTS.SERVER.ROOM_MEMBERS,
        result.members
      );
    }

    sendSuccess(
      res,
      {
        roomCode: result.roomCode,
        removedUserId: result.removedUserId,
        members: result.members,
      },
      'Member removed from room successfully'
    );
  }
);

roomRouter.post(
  '/:roomCode/polls',
  requireAuth,
  validateRequest(createPollRequestSchema),
  (req: AuthenticatedRequest, res) => {
    const { roomCode } = req.params as { roomCode: string };
    const { question, options } = req.body as {
      question: string;
      options: string[];
    };
    const poll = pollService.createPoll(
      req.user!.id,
      roomCode,
      question,
      options
    );

    const io = getSocketServer();
    if (io) {
      io.to(poll.roomCode).emit(SOCKET_EVENTS.SERVER.POLL_CREATED, { poll });
    }

    sendSuccess(res, { poll }, 'Poll created successfully', 201);
  }
);
