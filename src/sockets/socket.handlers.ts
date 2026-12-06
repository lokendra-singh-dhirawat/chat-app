import { Server, Socket } from 'socket.io';
import { z } from 'zod';
import { formatZodError } from '../middleware/validation.middleware';
import {
  gameActionPayloadSchema,
  gameStartPayloadSchema,
} from '../modules/games/game.schema';
import { gameService } from '../modules/games/game.service';
import {
  emojiSchema,
  messageContentSchema,
} from '../modules/messages/message.schema';
import { messageService } from '../modules/messages/message.service';
import {
  pollOptionsSchema,
  pollQuestionSchema,
} from '../modules/polls/poll.schema';
import { pollService } from '../modules/polls/poll.service';
import {
  roomCodeSchema,
  roomDescriptionSchema,
  roomNameSchema,
} from '../modules/rooms/room.schema';
import { roomService } from '../modules/rooms/room.service';
import { usernameSchema } from '../modules/users/user.schema';
import { toPublicUser, userService } from '../modules/users/user.service';
import { memoryStore } from '../storage/memory.store';
import { AppError, ErrorCodes } from '../utils/errors';
import { verifySessionToken } from '../utils/token';
import { SOCKET_EVENTS } from './events';

type AckCallback = (response: unknown) => void;

const userJoinPayloadSchema = z.union([
  z.object({
    token: z.string().min(1, 'Session token is required'),
  }),
  z.object({
    username: usernameSchema,
  }),
]);

const roomCreatePayloadSchema = z.object({
  name: roomNameSchema,
  description: roomDescriptionSchema,
});

const roomCodePayloadSchema = z.object({
  roomCode: roomCodeSchema,
});

const messageSendPayloadSchema = z.object({
  roomCode: roomCodeSchema,
  content: messageContentSchema,
  replyTo: z.string().uuid('Invalid replyTo message ID').optional(),
});

const messageEditPayloadSchema = z.object({
  messageId: z.string().uuid('Invalid message ID'),
  content: messageContentSchema,
});

const messageDeletePayloadSchema = z.object({
  messageId: z.string().uuid('Invalid message ID'),
});

const messageReactPayloadSchema = z.object({
  messageId: z.string().uuid('Invalid message ID'),
  emoji: emojiSchema,
});

const pollCreatePayloadSchema = z.object({
  roomCode: roomCodeSchema,
  question: pollQuestionSchema,
  options: pollOptionsSchema,
});

const pollVotePayloadSchema = z.object({
  pollId: z.string().uuid('Invalid poll ID'),
  optionId: z.string().uuid('Invalid option ID'),
});

function emitError(socket: Socket, err: unknown, ack?: AckCallback): void {
  let payload: { code: string; message: string; details?: unknown };

  if (err instanceof AppError) {
    payload = {
      code: err.code,
      message: err.message,
      ...(err.details !== undefined ? { details: err.details } : {}),
    };
  } else if (err instanceof z.ZodError) {
    payload = {
      code: ErrorCodes.VALIDATION_ERROR,
      message: err.issues[0]?.message || 'Invalid event payload',
      details: formatZodError(err),
    };
  } else {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[VibeChat Socket Error]', err);
    }
    payload = {
      code: ErrorCodes.INTERNAL_ERROR,
      message: 'An unexpected server error occurred',
    };
  }

  socket.emit(SOCKET_EVENTS.SERVER.ERROR, payload);
  if (typeof ack === 'function') {
    ack({ success: false, error: payload });
  }
}

function sendAckSuccess(ack: AckCallback | undefined, data: unknown): void {
  if (typeof ack === 'function') {
    ack({ success: true, data });
  }
}

function getAuthenticatedUserId(socket: Socket): string {
  const userId = socket.data.userId as string | undefined;
  if (!userId || !memoryStore.users.has(userId)) {
    throw new AppError(
      ErrorCodes.UNAUTHORIZED,
      'You must join with a username or valid session token first',
      401
    );
  }
  return userId;
}

function parsePayload<T>(schema: z.ZodType<T>, raw: unknown): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw parsed.error;
  }
  return parsed.data;
}

function getTypingUsersList(roomCode: string): Array<{ userId: string; username: string }> {
  const set = memoryStore.typingUsers.get(roomCode);
  if (!set) return [];
  const result: Array<{ userId: string; username: string }> = [];
  for (const id of set) {
    const user = memoryStore.users.get(id);
    if (user) {
      result.push({ userId: user.id, username: user.username });
    }
  }
  return result;
}

function bindExistingUserToSocket(io: Server, socket: Socket, token: string) {
  const verified = verifySessionToken(token);
  if (!verified) {
    throw new AppError(
      ErrorCodes.UNAUTHORIZED,
      'Invalid or tampered session token',
      401
    );
  }

  const user = userService.attachSocket(verified.userId, socket.id);
  socket.data.userId = user.id;

  // Re-join all rooms the user belongs to (supports seamless reconnection & REST-to-Socket handoff)
  for (const roomCode of Array.from(user.rooms)) {
    const room = memoryStore.rooms.get(roomCode);
    if (!room) {
      user.rooms.delete(roomCode);
      continue;
    }
    roomService.cancelRoomCleanup(roomCode);
    socket.join(roomCode);
    io.to(roomCode).emit(SOCKET_EVENTS.SERVER.USER_JOINED, {
      roomCode,
      user: toPublicUser(user),
      reconnected: true,
    });
    io.to(roomCode).emit(
      SOCKET_EVENTS.SERVER.ROOM_MEMBERS,
      roomService.getRoomMembers(roomCode)
    );
  }

  return {
    user: toPublicUser(user),
    token,
    rooms: Array.from(user.rooms),
  };
}

export function registerSocketHandlers(io: Server, socket: Socket): void {
  // Optional automatic auth via handshake.auth.token
  const handshakeToken =
    typeof socket.handshake.auth?.token === 'string'
      ? socket.handshake.auth.token
      : null;

  if (handshakeToken) {
    try {
      const bound = bindExistingUserToSocket(io, socket, handshakeToken);
      socket.emit(SOCKET_EVENTS.SERVER.USER_JOINED, {
        user: bound.user,
        token: bound.token,
        rooms: bound.rooms,
        reconnected: true,
      });
    } catch (err) {
      emitError(socket, err);
    }
  }

  socket.on(
    SOCKET_EVENTS.CLIENT.USER_JOIN,
    (rawPayload: unknown, ack?: AckCallback) => {
      try {
        const payload = parsePayload(userJoinPayloadSchema, rawPayload);

        if ('token' in payload) {
          const bound = bindExistingUserToSocket(io, socket, payload.token);
          socket.emit(SOCKET_EVENTS.SERVER.USER_JOINED, {
            user: bound.user,
            token: bound.token,
            rooms: bound.rooms,
            reconnected: true,
          });
          sendAckSuccess(ack, bound);
          return;
        }

        const created = userService.createUser(payload.username, socket.id);
        socket.data.userId = created.user.id;
        socket.emit(SOCKET_EVENTS.SERVER.USER_JOINED, created);
        sendAckSuccess(ack, created);
      } catch (err) {
        emitError(socket, err, ack);
      }
    }
  );

  socket.on(
    SOCKET_EVENTS.CLIENT.ROOM_CREATE,
    (rawPayload: unknown, ack?: AckCallback) => {
      try {
        const userId = getAuthenticatedUserId(socket);
        const payload = parsePayload(roomCreatePayloadSchema, rawPayload);
        const result = roomService.createRoom(
          userId,
          payload.name,
          payload.description
        );

        socket.join(result.room.code);
        socket.emit(SOCKET_EVENTS.SERVER.ROOM_CREATED, result);
        io.to(result.room.code).emit(
          SOCKET_EVENTS.SERVER.ROOM_MEMBERS,
          result.members
        );
        sendAckSuccess(ack, result);
      } catch (err) {
        emitError(socket, err, ack);
      }
    }
  );

  socket.on(
    SOCKET_EVENTS.CLIENT.ROOM_JOIN,
    (rawPayload: unknown, ack?: AckCallback) => {
      try {
        const userId = getAuthenticatedUserId(socket);
        const payload = parsePayload(roomCodePayloadSchema, rawPayload);
        const result = roomService.joinRoom(userId, payload.roomCode);
        const user = userService.getUserById(userId);
        const recentMessages = messageService.getRoomMessages(
          userId,
          result.room.code,
          50
        );

        socket.join(result.room.code);

        const joinedData = {
          room: result.room,
          members: result.members,
          messages: recentMessages,
        };
        socket.emit(SOCKET_EVENTS.SERVER.ROOM_JOINED, joinedData);

        if (!result.alreadyMember) {
          socket.to(result.room.code).emit(SOCKET_EVENTS.SERVER.USER_JOINED, {
            roomCode: result.room.code,
            user: toPublicUser(user),
          });
        }

        io.to(result.room.code).emit(
          SOCKET_EVENTS.SERVER.ROOM_MEMBERS,
          result.members
        );
        sendAckSuccess(ack, joinedData);
      } catch (err) {
        emitError(socket, err, ack);
      }
    }
  );

  socket.on(
    SOCKET_EVENTS.CLIENT.ROOM_LEAVE,
    (rawPayload: unknown, ack?: AckCallback) => {
      try {
        const userId = getAuthenticatedUserId(socket);
        const user = userService.getUserById(userId);
        const payload = parsePayload(roomCodePayloadSchema, rawPayload);

        const wasTyping =
          memoryStore.typingUsers.get(payload.roomCode)?.has(userId) ?? false;

        const result = roomService.leaveRoom(userId, payload.roomCode);
        socket.leave(result.roomCode);

        if (!result.roomDeleted && result.members) {
          if (wasTyping) {
            io.to(result.roomCode).emit(SOCKET_EVENTS.SERVER.TYPING_UPDATE, {
              roomCode: result.roomCode,
              userId: user.id,
              username: user.username,
              isTyping: false,
              typingUsers: getTypingUsersList(result.roomCode),
            });
          }

          io.to(result.roomCode).emit(SOCKET_EVENTS.SERVER.USER_LEFT, {
            roomCode: result.roomCode,
            userId: user.id,
            username: user.username,
            reason: 'left',
          });
          io.to(result.roomCode).emit(
            SOCKET_EVENTS.SERVER.ROOM_MEMBERS,
            result.members
          );
        }

        sendAckSuccess(ack, {
          roomCode: result.roomCode,
          roomDeleted: result.roomDeleted,
        });
      } catch (err) {
        emitError(socket, err, ack);
      }
    }
  );

  socket.on(
    SOCKET_EVENTS.CLIENT.MESSAGE_SEND,
    (rawPayload: unknown, ack?: AckCallback) => {
      try {
        const userId = getAuthenticatedUserId(socket);
        const payload = parsePayload(messageSendPayloadSchema, rawPayload);
        const message = messageService.sendMessage(
          userId,
          payload.roomCode,
          payload.content,
          { replyTo: payload.replyTo }
        );

        // Clear typing status when user sends a message
        const typingSet = memoryStore.typingUsers.get(message.roomCode);
        if (typingSet?.delete(userId)) {
          socket.to(message.roomCode).emit(SOCKET_EVENTS.SERVER.TYPING_UPDATE, {
            roomCode: message.roomCode,
            userId,
            username: message.senderUsername,
            isTyping: false,
            typingUsers: getTypingUsersList(message.roomCode),
          });
        }

        io.to(message.roomCode).emit(SOCKET_EVENTS.SERVER.MESSAGE_NEW, {
          message,
        });
        sendAckSuccess(ack, { message });
      } catch (err) {
        emitError(socket, err, ack);
      }
    }
  );

  socket.on(
    SOCKET_EVENTS.CLIENT.MESSAGE_EDIT,
    (rawPayload: unknown, ack?: AckCallback) => {
      try {
        const userId = getAuthenticatedUserId(socket);
        const payload = parsePayload(messageEditPayloadSchema, rawPayload);
        const message = messageService.editMessage(
          userId,
          payload.messageId,
          payload.content
        );

        io.to(message.roomCode).emit(SOCKET_EVENTS.SERVER.MESSAGE_UPDATED, {
          message,
        });
        sendAckSuccess(ack, { message });
      } catch (err) {
        emitError(socket, err, ack);
      }
    }
  );

  socket.on(
    SOCKET_EVENTS.CLIENT.MESSAGE_DELETE,
    (rawPayload: unknown, ack?: AckCallback) => {
      try {
        const userId = getAuthenticatedUserId(socket);
        const payload = parsePayload(messageDeletePayloadSchema, rawPayload);
        const result = messageService.deleteMessage(userId, payload.messageId);

        io.to(result.roomCode).emit(SOCKET_EVENTS.SERVER.MESSAGE_DELETED, {
          messageId: result.messageId,
          roomCode: result.roomCode,
          roomId: result.roomId,
        });
        sendAckSuccess(ack, result);
      } catch (err) {
        emitError(socket, err, ack);
      }
    }
  );

  socket.on(
    SOCKET_EVENTS.CLIENT.MESSAGE_REACT,
    (rawPayload: unknown, ack?: AckCallback) => {
      try {
        const userId = getAuthenticatedUserId(socket);
        const payload = parsePayload(messageReactPayloadSchema, rawPayload);
        const result = messageService.toggleReaction(
          userId,
          payload.messageId,
          payload.emoji
        );

        io.to(result.roomCode).emit(SOCKET_EVENTS.SERVER.MESSAGE_REACTION, result);
        sendAckSuccess(ack, result);
      } catch (err) {
        emitError(socket, err, ack);
      }
    }
  );

  socket.on(
    SOCKET_EVENTS.CLIENT.TYPING_START,
    (rawPayload: unknown, ack?: AckCallback) => {
      try {
        const userId = getAuthenticatedUserId(socket);
        const user = userService.getUserById(userId);
        const payload = parsePayload(roomCodePayloadSchema, rawPayload);
        const room = roomService.getRoomOrThrow(payload.roomCode);
        roomService.assertMember(room, userId);

        let typingSet = memoryStore.typingUsers.get(room.code);
        if (!typingSet) {
          typingSet = new Set<string>();
          memoryStore.typingUsers.set(room.code, typingSet);
        }
        typingSet.add(userId);

        // Broadcast ONLY to other members in the room, never back to sender
        socket.to(room.code).emit(SOCKET_EVENTS.SERVER.TYPING_UPDATE, {
          roomCode: room.code,
          userId: user.id,
          username: user.username,
          isTyping: true,
          typingUsers: getTypingUsersList(room.code),
        });
        sendAckSuccess(ack, { roomCode: room.code, isTyping: true });
      } catch (err) {
        emitError(socket, err, ack);
      }
    }
  );

  socket.on(
    SOCKET_EVENTS.CLIENT.TYPING_STOP,
    (rawPayload: unknown, ack?: AckCallback) => {
      try {
        const userId = getAuthenticatedUserId(socket);
        const user = userService.getUserById(userId);
        const payload = parsePayload(roomCodePayloadSchema, rawPayload);
        const room = roomService.getRoomOrThrow(payload.roomCode);
        roomService.assertMember(room, userId);

        memoryStore.typingUsers.get(room.code)?.delete(userId);

        // Broadcast ONLY to other members in the room, never back to sender
        socket.to(room.code).emit(SOCKET_EVENTS.SERVER.TYPING_UPDATE, {
          roomCode: room.code,
          userId: user.id,
          username: user.username,
          isTyping: false,
          typingUsers: getTypingUsersList(room.code),
        });
        sendAckSuccess(ack, { roomCode: room.code, isTyping: false });
      } catch (err) {
        emitError(socket, err, ack);
      }
    }
  );

  socket.on(
    SOCKET_EVENTS.CLIENT.POLL_CREATE,
    (rawPayload: unknown, ack?: AckCallback) => {
      try {
        const userId = getAuthenticatedUserId(socket);
        const payload = parsePayload(pollCreatePayloadSchema, rawPayload);
        const poll = pollService.createPoll(
          userId,
          payload.roomCode,
          payload.question,
          payload.options
        );

        io.to(poll.roomCode).emit(SOCKET_EVENTS.SERVER.POLL_CREATED, { poll });
        sendAckSuccess(ack, { poll });
      } catch (err) {
        emitError(socket, err, ack);
      }
    }
  );

  socket.on(
    SOCKET_EVENTS.CLIENT.POLL_VOTE,
    (rawPayload: unknown, ack?: AckCallback) => {
      try {
        const userId = getAuthenticatedUserId(socket);
        const payload = parsePayload(pollVotePayloadSchema, rawPayload);
        const poll = pollService.vote(userId, payload.pollId, payload.optionId);

        io.to(poll.roomCode).emit(SOCKET_EVENTS.SERVER.POLL_UPDATED, { poll });
        sendAckSuccess(ack, { poll });
      } catch (err) {
        emitError(socket, err, ack);
      }
    }
  );

  socket.on(
    SOCKET_EVENTS.CLIENT.GAME_START,
    (rawPayload: unknown, ack?: AckCallback) => {
      try {
        const userId = getAuthenticatedUserId(socket);
        const payload = parsePayload(gameStartPayloadSchema, rawPayload);
        const game = gameService.startGame(
          userId,
          payload.roomCode,
          payload.gameType,
          payload.totalRounds
        );

        io.to(game.roomCode).emit(SOCKET_EVENTS.SERVER.GAME_STARTED, { game });
        sendAckSuccess(ack, { game });
      } catch (err) {
        emitError(socket, err, ack);
      }
    }
  );

  socket.on(
    SOCKET_EVENTS.CLIENT.GAME_ACTION,
    (rawPayload: unknown, ack?: AckCallback) => {
      try {
        const userId = getAuthenticatedUserId(socket);
        const payload = parsePayload(gameActionPayloadSchema, rawPayload);
        const game = gameService.performAction(userId, payload.roomCode, {
          gameId: payload.gameId,
          action: payload.action,
          choice: payload.choice,
          optionIndex: payload.optionIndex,
        });

        io.to(game.roomCode).emit(SOCKET_EVENTS.SERVER.GAME_UPDATED, { game });
        sendAckSuccess(ack, { game });
      } catch (err) {
        emitError(socket, err, ack);
      }
    }
  );

  socket.on('disconnect', () => {
    const userId = socket.data.userId as string | undefined;
    if (!userId) return;

    const user = userService.detachSocket(userId, socket.id);
    if (!user || user.isOnline) {
      // User already reconnected on a newer socket
      return;
    }

    for (const roomCode of Array.from(user.rooms)) {
      if (!memoryStore.rooms.has(roomCode)) continue;

      const wasTyping = memoryStore.typingUsers.get(roomCode)?.delete(user.id);
      if (wasTyping) {
        io.to(roomCode).emit(SOCKET_EVENTS.SERVER.TYPING_UPDATE, {
          roomCode,
          userId: user.id,
          username: user.username,
          isTyping: false,
          typingUsers: getTypingUsersList(roomCode),
        });
      }

      io.to(roomCode).emit(SOCKET_EVENTS.SERVER.USER_LEFT, {
        roomCode,
        userId: user.id,
        username: user.username,
        reason: 'disconnected',
      });

      io.to(roomCode).emit(
        SOCKET_EVENTS.SERVER.ROOM_MEMBERS,
        roomService.getRoomMembers(roomCode)
      );

      roomService.scheduleCleanupIfNoOnlineMembers(roomCode);
    }
  });
}
