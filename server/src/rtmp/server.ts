import NodeMediaServer from 'node-media-server';
import { StreamManager } from '../services/StreamManager';
import { query, queryOne } from '../db';

interface RTMPServerConfig {
  port: number;
  streamManager: StreamManager;
}

interface User {
  id: string;
  email: string;
  stream_key: string;
}

export class RTMPServer {
  private nms: NodeMediaServer;
  private streamManager: StreamManager;
  private activeSessions: Map<string, { streamKey: string; userId: string }> = new Map();

  constructor(config: RTMPServerConfig) {
    this.streamManager = config.streamManager;

    const nmsConfig = {
      rtmp: {
        port: config.port,
        chunk_size: 60000,
        gop_cache: true,
        ping: 30,
        ping_timeout: 60
      },
      http: {
        port: parseInt(process.env.RTMP_HTTP_PORT || '8000'),
        allow_origin: '*',
        mediaroot: './media'
      },
      auth: {
        play: false,
        publish: true,
        secret: process.env.JWT_SECRET || 'multistream-secret'
      }
    };

    this.nms = new NodeMediaServer(nmsConfig);
    this.setupEventHandlers();
  }

  private setupEventHandlers() {
    // Validate stream key before allowing publish
    this.nms.on('prePublish', async (id: string, StreamPath: string, args: any) => {
      const session = this.nms.getSession(id);
      const streamKey = StreamPath.split('/').pop();

      if (!streamKey) {
        console.log(`[RTMP] Rejected session ${id}: No stream key provided`);
        session.reject();
        return;
      }

      // Validate stream key against database
      const user = await this.validateStreamKey(streamKey);

      if (!user) {
        console.log(`[RTMP] Rejected session ${id}: Invalid stream key`);
        session.reject();
        return;
      }

      // Store session info
      this.activeSessions.set(id, { streamKey, userId: user.id });
      console.log(`[RTMP] Authorized session ${id} for user ${user.email}`);
    });

    // Stream started
    this.nms.on('postPublish', async (id: string, StreamPath: string, args: any) => {
      const sessionInfo = this.activeSessions.get(id);
      if (!sessionInfo) return;

      console.log(`[RTMP] Stream started: ${sessionInfo.streamKey}`);

      // Start multistreaming to all enabled destinations
      await this.streamManager.startStream(sessionInfo.userId, sessionInfo.streamKey, {
        inputUrl: `rtmp://127.0.0.1:${process.env.RTMP_PORT || 1935}/live/${sessionInfo.streamKey}`
      });
    });

    // Stream ended
    this.nms.on('donePublish', async (id: string, StreamPath: string, args: any) => {
      const sessionInfo = this.activeSessions.get(id);
      if (!sessionInfo) return;

      console.log(`[RTMP] Stream ended: ${sessionInfo.streamKey}`);

      // Stop multistreaming
      await this.streamManager.stopStream(sessionInfo.userId);

      // Clean up session
      this.activeSessions.delete(id);
    });

    // Connection events
    this.nms.on('preConnect', (id: string, args: any) => {
      console.log(`[RTMP] Client connecting: ${id}`);
    });

    this.nms.on('postConnect', (id: string, args: any) => {
      console.log(`[RTMP] Client connected: ${id}`);
    });

    this.nms.on('doneConnect', (id: string, args: any) => {
      console.log(`[RTMP] Client disconnected: ${id}`);
      this.activeSessions.delete(id);
    });
  }

  private async validateStreamKey(streamKey: string): Promise<User | null> {
    try {
      const user = await queryOne<User>(
        'SELECT id, email, stream_key FROM users WHERE stream_key = $1',
        [streamKey]
      );
      return user;
    } catch (error) {
      console.error('[RTMP] Error validating stream key:', error);
      return null;
    }
  }

  public start() {
    this.nms.run();
    console.log(`[RTMP] Server started on port ${process.env.RTMP_PORT || 1935}`);
    console.log(`[RTMP] HTTP server started on port ${process.env.RTMP_HTTP_PORT || 8000}`);
  }

  public stop() {
    this.nms.stop();
    console.log('[RTMP] Server stopped');
  }

  public getActiveSessions() {
    return Array.from(this.activeSessions.entries()).map(([id, info]) => ({
      sessionId: id,
      ...info
    }));
  }
}
