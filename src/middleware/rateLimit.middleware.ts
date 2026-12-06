import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { ErrorCodes } from '../utils/errors';

export function createApiRateLimiter() {
  return rateLimit({
    windowMs: env.rateLimitWindowMs,
    max: env.rateLimitMaxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code: ErrorCodes.RATE_LIMITED,
          message: 'Too many requests. Please slow down and try again shortly.',
        },
      });
    },
  });
}
