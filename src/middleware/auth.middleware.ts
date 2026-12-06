import { NextFunction, Request, Response } from 'express';
import { memoryStore } from '../storage/memory.store';
import { User } from '../types';
import { AppError, ErrorCodes } from '../utils/errors';
import { verifySessionToken } from '../utils/token';

export interface AuthenticatedRequest extends Request {
  user?: User;
}

export function extractTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }

  const headerToken = req.headers['x-session-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }

  return null;
}

export function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const token = extractTokenFromRequest(req);
  if (!token) {
    return next(
      new AppError(
        ErrorCodes.UNAUTHORIZED,
        'Authentication token is required (Authorization: Bearer <token>)',
        401
      )
    );
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    return next(
      new AppError(
        ErrorCodes.UNAUTHORIZED,
        'Invalid or tampered session token',
        401
      )
    );
  }

  const user = memoryStore.users.get(payload.userId);
  if (!user) {
    return next(
      new AppError(
        ErrorCodes.USER_NOT_FOUND,
        'Session user no longer exists. Please join again.',
        401
      )
    );
  }

  req.user = user;
  next();
}
