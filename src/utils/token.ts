import crypto from 'crypto';
import { env } from '../config/env';

interface TokenPayload {
  userId: string;
  iat: number;
}

function signData(data: string): string {
  return crypto
    .createHmac('sha256', env.tokenSecret)
    .update(data)
    .digest('base64url');
}

export function generateSessionToken(userId: string): string {
  const payload: TokenPayload = {
    userId,
    iat: Date.now(),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const signature = signData(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  if (!token || typeof token !== 'string') {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }

  const [encodedPayload, providedSignature] = parts;
  if (!encodedPayload || !providedSignature) {
    return null;
  }

  const expectedSignature = signData(encodedPayload);
  const providedBuf = Buffer.from(providedSignature, 'utf8');
  const expectedBuf = Buffer.from(expectedSignature, 'utf8');

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<TokenPayload>;

    if (typeof parsed.userId !== 'string' || typeof parsed.iat !== 'number') {
      return null;
    }

    return {
      userId: parsed.userId,
      iat: parsed.iat,
    };
  } catch {
    return null;
  }
}
