export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    code: string,
    message: string,
    statusCode = 400,
    details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export const ErrorCodes = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  INVALID_JSON: 'INVALID_JSON',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  USER_NOT_FOUND: 'USER_NOT_FOUND',
  DUPLICATE_USERNAME: 'DUPLICATE_USERNAME',
  ROOM_NOT_FOUND: 'ROOM_NOT_FOUND',
  INVALID_ROOM_CODE: 'INVALID_ROOM_CODE',
  NOT_A_ROOM_MEMBER: 'NOT_A_ROOM_MEMBER',
  ALREADY_IN_ROOM: 'ALREADY_IN_ROOM',
  CANNOT_REMOVE_SELF: 'CANNOT_REMOVE_SELF',
  MESSAGE_NOT_FOUND: 'MESSAGE_NOT_FOUND',
  EMPTY_MESSAGE: 'EMPTY_MESSAGE',
  INVALID_REPLY_TARGET: 'INVALID_REPLY_TARGET',
  POLL_NOT_FOUND: 'POLL_NOT_FOUND',
  POLL_OPTION_NOT_FOUND: 'POLL_OPTION_NOT_FOUND',
  POLL_CLOSED: 'POLL_CLOSED',
  DUPLICATE_VOTE: 'DUPLICATE_VOTE',
  GAME_NOT_FOUND: 'GAME_NOT_FOUND',
  GAME_ALREADY_ACTIVE: 'GAME_ALREADY_ACTIVE',
  GAME_ALREADY_ENDED: 'GAME_ALREADY_ENDED',
  INVALID_GAME_ACTION: 'INVALID_GAME_ACTION',
  NOT_YOUR_TURN: 'NOT_YOUR_TURN',
  ALREADY_ANSWERED: 'ALREADY_ANSWERED',
  RATE_LIMITED: 'RATE_LIMITED',
  NOT_FOUND: 'NOT_FOUND',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;
