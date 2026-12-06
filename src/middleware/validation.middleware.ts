import { NextFunction, Request, Response } from 'express';
import { AnyZodObject, ZodError } from 'zod';
import { AppError, ErrorCodes } from '../utils/errors';

export function formatZodError(error: ZodError): Array<{ path: string; message: string }> {
  return error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));
}

export function validateRequest(schema: AnyZodObject) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse({
      body: req.body,
      params: req.params,
      query: req.query,
    });

    if (!result.success) {
      return next(
        new AppError(
          ErrorCodes.VALIDATION_ERROR,
          result.error.issues[0]?.message || 'Request validation failed',
          400,
          formatZodError(result.error)
        )
      );
    }

    if (result.data.body !== undefined) {
      req.body = result.data.body;
    }
    if (result.data.params !== undefined) {
      req.params = result.data.params;
    }
    if (result.data.query !== undefined) {
      req.query = result.data.query;
    }

    next();
  };
}
