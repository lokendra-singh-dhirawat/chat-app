import dotenv from 'dotenv';

dotenv.config();

function parseNumber(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function parseCorsOrigins(value: string | undefined): string[] {
  if (!value || value.trim() === '*') {
    return ['*'];
  }
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export const env = {
  port: parseNumber(process.env.PORT, 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigins: parseCorsOrigins(
    process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:5173'
  ),
  tokenSecret:
    process.env.TOKEN_SECRET || 'vibechat-local-dev-secret-change-in-production',
  rateLimitWindowMs: parseNumber(process.env.RATE_LIMIT_WINDOW_MS, 60_000),
  rateLimitMaxRequests: parseNumber(process.env.RATE_LIMIT_MAX_REQUESTS, 120),
  roomCleanupDelayMs: parseNumber(process.env.ROOM_CLEANUP_DELAY_MS, 30_000),
} as const;
