import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { createApiRateLimiter } from './middleware/rateLimit.middleware';
import { messageRouter } from './modules/messages/message.routes';
import { pollRouter } from './modules/polls/poll.routes';
import { roomRouter } from './modules/rooms/room.routes';
import { userRouter } from './modules/users/user.routes';
import { memoryStore } from './storage/memory.store';
import { sendSuccess } from './utils/response';

export function createApp(): Express {
  const app = express();
  app.set('trust proxy', 1);

  const corsOrigin = env.corsOrigins.includes('*') ? '*' : env.corsOrigins;

  app.use(helmet());
  app.use(
    cors({
      origin: corsOrigin,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-session-token'],
      credentials: !env.corsOrigins.includes('*'),
    })
  );
  app.use(express.json({ limit: '64kb' }));
  app.use('/api', createApiRateLimiter());

  app.get('/api/health', (_req, res) => {
    sendSuccess(
      res,
      {
        status: 'ok',
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
        stats: {
          users: memoryStore.users.size,
          rooms: memoryStore.rooms.size,
          messages: memoryStore.messages.size,
          polls: memoryStore.polls.size,
          activeGames: memoryStore.roomActiveGame.size,
        },
      },
      'VibeChat backend is healthy'
    );
  });

  app.use('/api/users', userRouter);
  app.use('/api/rooms', roomRouter);
  app.use('/api/messages', messageRouter);
  app.use('/api/polls', pollRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
