import { v4 as uuidv4 } from 'uuid';
import { memoryStore } from '../../storage/memory.store';
import { PublicUser, User } from '../../types';
import { AppError, ErrorCodes } from '../../utils/errors';
import { sanitizeUsername } from '../../utils/sanitize';
import { generateSessionToken } from '../../utils/token';

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    username: user.username,
    isOnline: user.isOnline,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export class UserService {
  public createUser(
    rawUsername: string,
    socketId: string | null = null
  ): { user: PublicUser; token: string } {
    const username = sanitizeUsername(rawUsername);
    const now = new Date().toISOString();
    const id = uuidv4();

    const user: User = {
      id,
      username,
      socketId,
      isOnline: socketId !== null,
      rooms: new Set<string>(),
      createdAt: now,
      updatedAt: now,
    };

    memoryStore.users.set(id, user);
    const token = generateSessionToken(id);

    return {
      user: toPublicUser(user),
      token,
    };
  }

  public getUserById(userId: string): User {
    const user = memoryStore.users.get(userId);
    if (!user) {
      throw new AppError(
        ErrorCodes.USER_NOT_FOUND,
        'The requested user does not exist',
        404
      );
    }
    return user;
  }

  public updateUsername(
    actorUserId: string,
    targetUserId: string,
    rawUsername: string
  ): { user: PublicUser; affectedRooms: string[] } {
    if (actorUserId !== targetUserId) {
      throw new AppError(
        ErrorCodes.FORBIDDEN,
        'You can only update your own username',
        403
      );
    }

    const user = this.getUserById(targetUserId);
    const newUsername = sanitizeUsername(rawUsername);
    const normalizedNew = newUsername.toLowerCase();

    // Prevent duplicate active usernames in any room the user currently belongs to
    for (const roomCode of user.rooms) {
      const room = memoryStore.rooms.get(roomCode);
      if (!room) continue;
      for (const memberId of room.memberIds) {
        if (memberId === user.id) continue;
        const member = memoryStore.users.get(memberId);
        if (member && member.username.toLowerCase() === normalizedNew) {
          throw new AppError(
            ErrorCodes.DUPLICATE_USERNAME,
            `Username "${newUsername}" is already taken in room ${roomCode}`,
            409
          );
        }
      }
    }

    user.username = newUsername;
    user.updatedAt = new Date().toISOString();

    return {
      user: toPublicUser(user),
      affectedRooms: Array.from(user.rooms),
    };
  }

  public attachSocket(userId: string, socketId: string): User {
    const user = this.getUserById(userId);
    user.socketId = socketId;
    user.isOnline = true;
    user.updatedAt = new Date().toISOString();
    return user;
  }

  public detachSocket(userId: string, socketId: string): User | null {
    const user = memoryStore.users.get(userId);
    if (!user) return null;

    // Only clear if this socket is still the active one (handles fast reconnects)
    if (user.socketId === socketId) {
      user.socketId = null;
      user.isOnline = false;
      user.updatedAt = new Date().toISOString();
    }
    return user;
  }
}

export const userService = new UserService();
