import { NextFunction, Request, Response } from 'express';
import { AppError, ErrorCodes } from '../utils/errors';
import { sendError } from '../utils/response';

export function notFoundHandler(req: Request, res: Response): void {
  sendError(
    res,
    ErrorCodes.NOT_FOUND,
    `Route ${req.method} ${req.originalUrl} not found`,
    404
  );
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    sendError(res, err.code, err.message, err.statusCode, err.details);
    return;
  }

  // Handle malformed JSON bodies from express.json()
  if (
    err instanceof SyntaxError &&
    typeof (err as { status?: number }).status === 'number' &&
    (err as { status?: number }).status === 400 &&
    'body' in err
  ) {
    sendError(
      res,
      ErrorCodes.INVALID_JSON,
      'Malformed JSON in request body',
      400
    );
    return;
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('[VibeChat Error]', err);
  }

  sendError(
    res,
    ErrorCodes.INTERNAL_ERROR,
    'An unexpected internal server error occurred',
    500
  );
}
