import http from 'http';
import { createApp } from './app';
import { env } from './config/env';
import { initSocketServer } from './sockets';

export function createVibeChatServer() {
  const app = createApp();
  const httpServer = http.createServer(app);
  const io = initSocketServer(httpServer);
  return { app, httpServer, io };
}

if (require.main === module) {
  const { httpServer } = createVibeChatServer();

  httpServer.listen(env.port, () => {
    console.log(`VibeChat backend listening on http://localhost:${env.port}`);
  });

  const shutdown = () => {
    console.log('\nShutting down VibeChat backend...');
    httpServer.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
