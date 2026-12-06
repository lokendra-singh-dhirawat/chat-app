import { v4 as uuidv4 } from 'uuid';
import { memoryStore } from '../../storage/memory.store';
import { Message, MessageType } from '../../types';
import { AppError, ErrorCodes } from '../../utils/errors';
import { sanitizeText } from '../../utils/sanitize';
import { roomService } from '../rooms/room.service';
import { userService } from '../users/user.service';

export class MessageService {
  public sendMessage(
    senderId: string,
    rawRoomCode: string,
    rawContent: string,
    options?: {
      replyTo?: string;
      type?: MessageType;
    }
  ): Message {
    const user = userService.getUserById(senderId);
    const room = roomService.getRoomOrThrow(rawRoomCode);
    roomService.assertMember(room, user.id);

    const content = sanitizeText(rawContent, true);
    if (!content) {
      throw new AppError(
        ErrorCodes.EMPTY_MESSAGE,
        'Message content cannot be empty',
        400
      );
    }

    if (content.length > 2000) {
      throw new AppError(
        ErrorCodes.VALIDATION_ERROR,
        'Message content must be at most 2000 characters long',
        400
      );
    }

    if (options?.replyTo) {
      const targetMessage = memoryStore.messages.get(options.replyTo);
      if (!targetMessage || targetMessage.roomCode !== room.code) {
        throw new AppError(
          ErrorCodes.INVALID_REPLY_TARGET,
          'The message you are replying to does not exist in this room',
          404
        );
      }
    }

    const message: Message = {
      id: uuidv4(),
      roomId: room.id,
      roomCode: room.code,
      senderId: user.id,
      senderUsername: user.username,
      content,
      type: options?.type || 'text',
      timestamp: new Date().toISOString(),
      ...(options?.replyTo ? { replyTo: options.replyTo } : {}),
      reactions: {},
    };

    memoryStore.messages.set(message.id, message);
    const roomMsgIds = memoryStore.roomMessages.get(room.code) || [];
    roomMsgIds.push(message.id);
    memoryStore.roomMessages.set(room.code, roomMsgIds);

    return message;
  }

  public getRoomMessages(
    requesterId: string,
    rawRoomCode: string,
    limit = 50,
    beforeMessageId?: string
  ): Message[] {
    const room = roomService.getRoomOrThrow(rawRoomCode);
    roomService.assertMember(room, requesterId);

    const messageIds = memoryStore.roomMessages.get(room.code) || [];
    let endIndex = messageIds.length;

    if (beforeMessageId) {
      const idx = messageIds.indexOf(beforeMessageId);
      if (idx !== -1) {
        endIndex = idx;
      }
    }

    const startIndex = Math.max(0, endIndex - limit);
    const slice = messageIds.slice(startIndex, endIndex);

    const messages: Message[] = [];
    for (const id of slice) {
      const msg = memoryStore.messages.get(id);
      if (msg) {
        messages.push(msg);
      }
    }
    return messages;
  }

  public editMessage(
    actorUserId: string,
    messageId: string,
    rawContent: string
  ): Message {
    const message = memoryStore.messages.get(messageId);
    if (!message) {
      throw new AppError(
        ErrorCodes.MESSAGE_NOT_FOUND,
        'The requested message does not exist',
        404
      );
    }

    if (message.senderId !== actorUserId) {
      throw new AppError(
        ErrorCodes.FORBIDDEN,
        'You can only edit your own messages',
        403
      );
    }

    const content = sanitizeText(rawContent, true);
    if (!content) {
      throw new AppError(
        ErrorCodes.EMPTY_MESSAGE,
        'Message content cannot be empty',
        400
      );
    }

    if (content.length > 2000) {
      throw new AppError(
        ErrorCodes.VALIDATION_ERROR,
        'Message content must be at most 2000 characters long',
        400
      );
    }

    message.content = content;
    message.editedAt = new Date().toISOString();
    return message;
  }

  public deleteMessage(
    actorUserId: string,
    messageId: string
  ): { messageId: string; roomCode: string; roomId: string } {
    const message = memoryStore.messages.get(messageId);
    if (!message) {
      throw new AppError(
        ErrorCodes.MESSAGE_NOT_FOUND,
        'The requested message does not exist',
        404
      );
    }

    if (message.senderId !== actorUserId) {
      throw new AppError(
        ErrorCodes.FORBIDDEN,
        'You can only delete your own messages',
        403
      );
    }

    const { roomCode, roomId } = message;
    memoryStore.messages.delete(messageId);

    const roomMsgIds = memoryStore.roomMessages.get(roomCode);
    if (roomMsgIds) {
      const idx = roomMsgIds.indexOf(messageId);
      if (idx !== -1) {
        roomMsgIds.splice(idx, 1);
      }
    }

    return { messageId, roomCode, roomId };
  }

  public toggleReaction(
    actorUserId: string,
    messageId: string,
    rawEmoji: string
  ): {
    messageId: string;
    roomCode: string;
    emoji: string;
    action: 'added' | 'removed';
    reactions: Record<string, string[]>;
  } {
    const message = memoryStore.messages.get(messageId);
    if (!message) {
      throw new AppError(
        ErrorCodes.MESSAGE_NOT_FOUND,
        'The requested message does not exist',
        404
      );
    }

    const room = roomService.getRoomOrThrow(message.roomCode);
    roomService.assertMember(room, actorUserId);

    const emoji = sanitizeText(rawEmoji);
    if (!emoji || emoji.length > 16) {
      throw new AppError(
        ErrorCodes.VALIDATION_ERROR,
        'Emoji must be between 1 and 16 characters',
        400
      );
    }

    const existingReactors = message.reactions[emoji] || [];
    const idx = existingReactors.indexOf(actorUserId);
    let action: 'added' | 'removed';

    if (idx === -1) {
      message.reactions[emoji] = [...existingReactors, actorUserId];
      action = 'added';
    } else {
      const updated = existingReactors.filter((id) => id !== actorUserId);
      if (updated.length === 0) {
        delete message.reactions[emoji];
      } else {
        message.reactions[emoji] = updated;
      }
      action = 'removed';
    }

    return {
      messageId: message.id,
      roomCode: message.roomCode,
      emoji,
      action,
      reactions: message.reactions,
    };
  }
}

export const messageService = new MessageService();
