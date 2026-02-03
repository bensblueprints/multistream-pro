import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '../.env' });

// Import routes
import authRoutes from './routes/auth';
import streamRoutes from './routes/stream';
import destinationsRoutes from './routes/destinations';
import connectionsRoutes from './routes/connections';
import analyticsRoutes from './routes/analytics';

// Import middleware
import { errorHandler } from './middleware/errorHandler';
import { authenticateToken } from './middleware/auth';

// Import services
import { RTMPServer } from './rtmp/server';
import { StreamManager } from './services/StreamManager';

const app = express();
const httpServer = createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    methods: ['GET', 'POST']
  }
});

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/stream', authenticateToken, streamRoutes);
app.use('/api/destinations', authenticateToken, destinationsRoutes);
app.use('/api/connections', authenticateToken, connectionsRoutes);
app.use('/api/analytics', authenticateToken, analyticsRoutes);

// Error handling
app.use(errorHandler);

// Initialize Stream Manager with Socket.IO
const streamManager = new StreamManager(io);
export { streamManager };

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('join:stream', (streamKey: string) => {
    socket.join(`stream:${streamKey}`);
    console.log(`Client ${socket.id} joined stream:${streamKey}`);
  });

  socket.on('leave:stream', (streamKey: string) => {
    socket.leave(`stream:${streamKey}`);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Start servers
const PORT = process.env.PORT || 3001;
const RTMP_PORT = parseInt(process.env.RTMP_PORT || '1935');

httpServer.listen(PORT, () => {
  console.log(`API Server running on port ${PORT}`);
});

// Start RTMP Server
const rtmpServer = new RTMPServer({
  port: RTMP_PORT,
  streamManager
});
rtmpServer.start();

export { io, rtmpServer };
