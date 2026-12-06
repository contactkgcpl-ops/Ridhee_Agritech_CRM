import http from 'http';
import { app } from './app';
import { env } from './config/env';
import { connectDB } from './config/db';
import { initSocket } from './config/socket';

const server = http.createServer(app);

// Initialize WebSockets
initSocket(server);

async function startServer() {
  try {
    await connectDB();
    server.listen(env.PORT, () => {
      console.log(`🚀 ERP Backend API Server listening on port ${env.PORT} [${env.NODE_ENV}]`);
      console.log(`📡 Socket.IO Real-Time Gateway ready`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();

