import { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { env } from '../config/env';
import { registerSocketHandlers } from './socket.handlers';

let ioInstance: Server | null = null;

export function getSocketServer(): Server | null {
  return ioInstance;
}

export function initSocketServer(httpServer: HttpServer): Server {
  const corsOrigin = env.corsOrigins.includes('*') ? '*' : env.corsOrigins;

  const io = new Server(httpServer, {
    cors: {
      origin: corsOrigin,
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      credentials: !env.corsOrigins.includes('*'),
    },
  });

  io.on('connection', (socket) => {
    registerSocketHandlers(io, socket);
  });

  ioInstance = io;
  return io;
}
