import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { env } from './env';

let io: SocketIOServer | null = null;

export function initSocket(server: HttpServer): SocketIOServer {
  const allowedOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean);
  io = new SocketIOServer(server, {
    cors: {
      origin: allowedOrigins.length > 1 ? allowedOrigins : allowedOrigins[0] || '*',
      credentials: true
    }
  });

  io.on('connection', (socket: Socket) => {
    // Join company and user specific rooms for targeted events
    socket.on('join_company', (companyId: string) => {
      socket.join(`company_${companyId}`);
    });

    socket.on('join_user', (userId: string) => {
      socket.join(`user_${userId}`);
    });

    socket.on('disconnect', () => {
      // client disconnected
    });
  });

  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

export function emitCompanyEvent(companyId: string, event: string, data: any) {
  if (io) {
    io.to(`company_${companyId}`).emit(event, data);
  }
}

export function emitUserEvent(userId: string, event: string, data: any) {
  if (io) {
    io.to(`user_${userId}`).emit(event, data);
  }
}

