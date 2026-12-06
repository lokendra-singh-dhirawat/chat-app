import { v4 as uuidv4 } from 'uuid';
import { env } from '../../config/env';
import { memoryStore } from '../../storage/memory.store';
import { PublicRoom, Room, RoomMember } from '../../types';
import { AppError, ErrorCodes } from '../../utils/errors';
import { generateRoomCode, normalizeRoomCode } from '../../utils/generateRoomCode';
import { sanitizeText } from '../../utils/sanitize';
import { toPublicUser, userService } from '../users/user.service';

export interface RoomMembersPayload {
  roomId: string;
  roomCode: string;
  adminId: string;
  members: RoomMember[];
  onlineCount: number;
  totalCount: number;
}

export class RoomService {
  public toPublicRoom(room: Room): PublicRoom {
    let onlineCount = 0;
    for (const memberId of room.memberIds) {
      const user = memoryStore.users.get(memberId);
      if (user?.isOnline) {
        onlineCount++;
      }
    }

    return {
      id: room.id,
      code: room.code,
      name: room.name,
      ...(room.description ? { description: room.description } : {}),
      adminId: room.adminId,
      memberCount: room.memberIds.size,
      onlineCount,
      createdAt: room.createdAt,
      updatedAt: room.updatedAt,
    };
  }

  public getRoomOrThrow(rawCode: string): Room {
    const code = normalizeRoomCode(rawCode);
    if (!/^[A-Z0-9]{6}$/.test(code)) {
      throw new AppError(
        ErrorCodes.INVALID_ROOM_CODE,
        'Room code must be a 6-character alphanumeric code',
        400
      );
    }

    const room = memoryStore.rooms.get(code);
    if (!room) {
      throw new AppError(
        ErrorCodes.ROOM_NOT_FOUND,
        'The requested room does not exist',
        404
      );
    }
    return room;
  }

  public assertMember(room: Room, userId: string): void {
    if (!room.memberIds.has(userId)) {
      throw new AppError(
        ErrorCodes.NOT_A_ROOM_MEMBER,
        'You must be a member of this room to perform this action',
        403
      );
    }
  }

  public createRoom(
    creatorId: string,
    rawName: string,
    rawDescription?: string
  ): { room: PublicRoom; members: RoomMembersPayload } {
    const creator = userService.getUserById(creatorId);
    const code = generateRoomCode(memoryStore.rooms);
    const now = new Date().toISOString();
    const name = sanitizeText(rawName);
    const description = rawDescription ? sanitizeText(rawDescription) : undefined;

    const room: Room = {
      id: uuidv4(),
      code,
      name,
      ...(description ? { description } : {}),
      adminId: creator.id,
      memberIds: new Set<string>([creator.id]),
      createdAt: now,
      updatedAt: now,
    };

    memoryStore.rooms.set(code, room);
    memoryStore.roomMessages.set(code, []);
    memoryStore.roomPolls.set(code, []);
    memoryStore.typingUsers.set(code, new Set<string>());
    creator.rooms.add(code);

    return {
      room: this.toPublicRoom(room),
      members: this.getRoomMembers(code),
    };
  }

  public joinRoom(
    userId: string,
    rawCode: string
  ): { room: PublicRoom; members: RoomMembersPayload; alreadyMember: boolean } {
    const user = userService.getUserById(userId);
    const room = this.getRoomOrThrow(rawCode);

    this.cancelRoomCleanup(room.code);

    if (room.memberIds.has(user.id)) {
      user.rooms.add(room.code);
      return {
        room: this.toPublicRoom(room),
        members: this.getRoomMembers(room.code),
        alreadyMember: true,
      };
    }

    // Prevent duplicate active usernames within the same room
    const normalizedUsername = user.username.toLowerCase();
    for (const memberId of room.memberIds) {
      const member = memoryStore.users.get(memberId);
      if (member && member.username.toLowerCase() === normalizedUsername) {
        throw new AppError(
          ErrorCodes.DUPLICATE_USERNAME,
          `Username "${user.username}" is already in use in room ${room.code}. Please update your username first.`,
          409
        );
      }
    }

    room.memberIds.add(user.id);
    room.updatedAt = new Date().toISOString();
    user.rooms.add(room.code);

    return {
      room: this.toPublicRoom(room),
      members: this.getRoomMembers(room.code),
      alreadyMember: false,
    };
  }

  public leaveRoom(
    userId: string,
    rawCode: string
  ): {
    roomCode: string;
    roomDeleted: boolean;
    members: RoomMembersPayload | null;
    newAdminId: string | null;
  } {
    const user = userService.getUserById(userId);
    const room = this.getRoomOrThrow(rawCode);

    this.assertMember(room, user.id);

    room.memberIds.delete(user.id);
    user.rooms.delete(room.code);
    memoryStore.typingUsers.get(room.code)?.delete(user.id);

    if (room.memberIds.size === 0) {
      this.deleteRoom(room.code);
      return {
        roomCode: room.code,
        roomDeleted: true,
        members: null,
        newAdminId: null,
      };
    }

    let newAdminId: string | null = null;
    if (room.adminId === user.id) {
      const nextAdmin = room.memberIds.values().next().value;
      if (nextAdmin) {
        room.adminId = nextAdmin;
        newAdminId = nextAdmin;
      }
    }

    room.updatedAt = new Date().toISOString();

    return {
      roomCode: room.code,
      roomDeleted: false,
      members: this.getRoomMembers(room.code),
      newAdminId,
    };
  }

  public removeMember(
    adminId: string,
    rawCode: string,
    targetUserId: string
  ): {
    roomCode: string;
    removedUserId: string;
    removedUserSocketId: string | null;
    removedUsername: string;
    members: RoomMembersPayload;
  } {
    const room = this.getRoomOrThrow(rawCode);

    if (room.adminId !== adminId) {
      throw new AppError(
        ErrorCodes.FORBIDDEN,
        'Only the room admin can remove members',
        403
      );
    }

    if (adminId === targetUserId) {
      throw new AppError(
        ErrorCodes.CANNOT_REMOVE_SELF,
        'Room admin cannot remove themselves. Leave the room instead.',
        400
      );
    }

    if (!room.memberIds.has(targetUserId)) {
      throw new AppError(
        ErrorCodes.NOT_A_ROOM_MEMBER,
        'The specified user is not a member of this room',
        404
      );
    }

    const targetUser = userService.getUserById(targetUserId);
    room.memberIds.delete(targetUserId);
    targetUser.rooms.delete(room.code);
    memoryStore.typingUsers.get(room.code)?.delete(targetUserId);
    room.updatedAt = new Date().toISOString();

    return {
      roomCode: room.code,
      removedUserId: targetUser.id,
      removedUserSocketId: targetUser.socketId,
      removedUsername: targetUser.username,
      members: this.getRoomMembers(room.code),
    };
  }

  public getRoomDetails(rawCode: string): PublicRoom {
    const room = this.getRoomOrThrow(rawCode);
    return this.toPublicRoom(room);
  }

  public getRoomMembers(rawCode: string): RoomMembersPayload {
    const room = this.getRoomOrThrow(rawCode);
    const members: RoomMember[] = [];
    let onlineCount = 0;

    for (const memberId of room.memberIds) {
      const user = memoryStore.users.get(memberId);
      if (!user) continue;
      if (user.isOnline) {
        onlineCount++;
      }
      members.push({
        ...toPublicUser(user),
        isAdmin: room.adminId === user.id,
      });
    }

    return {
      roomId: room.id,
      roomCode: room.code,
      adminId: room.adminId,
      members,
      onlineCount,
      totalCount: members.length,
    };
  }

  public scheduleCleanupIfNoOnlineMembers(roomCode: string): void {
    const room = memoryStore.rooms.get(roomCode);
    if (!room) return;

    const hasOnlineMember = Array.from(room.memberIds).some(
      (id) => memoryStore.users.get(id)?.isOnline
    );

    if (hasOnlineMember) {
      this.cancelRoomCleanup(roomCode);
      return;
    }

    if (memoryStore.cleanupTimers.has(roomCode)) {
      return;
    }

    const timer = setTimeout(() => {
      memoryStore.cleanupTimers.delete(roomCode);
      const currentRoom = memoryStore.rooms.get(roomCode);
      if (!currentRoom) return;

      const stillOffline = Array.from(currentRoom.memberIds).every(
        (id) => !memoryStore.users.get(id)?.isOnline
      );
      if (stillOffline) {
        this.deleteRoom(roomCode);
      }
    }, env.roomCleanupDelayMs);

    // Do not block process exit
    timer.unref();
    memoryStore.cleanupTimers.set(roomCode, timer);
  }

  public cancelRoomCleanup(roomCode: string): void {
    const timer = memoryStore.cleanupTimers.get(roomCode);
    if (timer) {
      clearTimeout(timer);
      memoryStore.cleanupTimers.delete(roomCode);
    }
  }

  public deleteRoom(roomCode: string): void {
    this.cancelRoomCleanup(roomCode);
    const room = memoryStore.rooms.get(roomCode);
    if (!room) return;

    for (const memberId of room.memberIds) {
      memoryStore.users.get(memberId)?.rooms.delete(roomCode);
    }

    const messageIds = memoryStore.roomMessages.get(roomCode) || [];
    for (const messageId of messageIds) {
      memoryStore.messages.delete(messageId);
    }
    memoryStore.roomMessages.delete(roomCode);

    const pollIds = memoryStore.roomPolls.get(roomCode) || [];
    for (const pollId of pollIds) {
      memoryStore.polls.delete(pollId);
      memoryStore.votes.delete(pollId);
    }
    memoryStore.roomPolls.delete(roomCode);

    const activeGameId = memoryStore.roomActiveGame.get(roomCode);
    if (activeGameId) {
      memoryStore.games.delete(activeGameId);
      memoryStore.roomActiveGame.delete(roomCode);
    }

    memoryStore.typingUsers.delete(roomCode);
    memoryStore.rooms.delete(roomCode);
  }
}

export const roomService = new RoomService();
