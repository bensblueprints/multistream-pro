import { spawn, ChildProcess } from 'child_process';
import { Server as SocketIOServer } from 'socket.io';
import { query, queryOne } from '../db';
import { v4 as uuidv4 } from 'uuid';

interface StreamDestination {
  id: string;
  name: string;
  platform: string;
  rtmp_url: string;
  stream_key: string;
  is_enabled: boolean;
}

interface StreamOptions {
  inputUrl: string;
}

interface ActiveStream {
  userId: string;
  streamKey: string;
  eventId: string;
  startedAt: Date;
  processes: Map<string, ChildProcess>;
  destinations: Map<string, { status: string; viewerCount: number }>;
}

export class StreamManager {
  private io: SocketIOServer;
  private activeStreams: Map<string, ActiveStream> = new Map();

  constructor(io: SocketIOServer) {
    this.io = io;
  }

  async startStream(userId: string, streamKey: string, options: StreamOptions): Promise<void> {
    // Check if already streaming
    if (this.activeStreams.has(userId)) {
      console.log(`[StreamManager] User ${userId} already has an active stream`);
      return;
    }

    // Get enabled destinations for user
    const destinations = await query<StreamDestination>(
      `SELECT id, name, platform, rtmp_url, stream_key, is_enabled
       FROM stream_destinations
       WHERE user_id = $1 AND is_enabled = true
       ORDER BY display_order`,
      [userId]
    );

    if (destinations.length === 0) {
      console.log(`[StreamManager] No enabled destinations for user ${userId}`);
      this.emitToUser(streamKey, 'stream:error', { message: 'No enabled destinations' });
      return;
    }

    // Create stream event
    const eventId = uuidv4();
    await query(
      `INSERT INTO stream_events (id, user_id, status, started_at) VALUES ($1, $2, 'live', NOW())`,
      [eventId, userId]
    );

    // Initialize active stream
    const activeStream: ActiveStream = {
      userId,
      streamKey,
      eventId,
      startedAt: new Date(),
      processes: new Map(),
      destinations: new Map()
    };

    this.activeStreams.set(userId, activeStream);

    // Emit stream started event
    this.emitToUser(streamKey, 'stream:started', {
      eventId,
      destinations: destinations.map(d => ({
        id: d.id,
        name: d.name,
        platform: d.platform,
        status: 'connecting'
      }))
    });

    // Start FFmpeg process for each destination
    for (const dest of destinations) {
      this.startDestinationStream(activeStream, dest, options.inputUrl);
    }
  }

  private startDestinationStream(
    activeStream: ActiveStream,
    destination: StreamDestination,
    inputUrl: string
  ): void {
    const outputUrl = `${destination.rtmp_url}/${destination.stream_key}`;

    // FFmpeg command to copy stream to destination
    const args = [
      '-re',
      '-i', inputUrl,
      '-c:v', 'copy',
      '-c:a', 'copy',
      '-f', 'flv',
      '-flvflags', 'no_duration_filesize',
      outputUrl
    ];

    console.log(`[StreamManager] Starting stream to ${destination.platform}: ${destination.name}`);

    const process = spawn('ffmpeg', args, {
      stdio: ['ignore', 'pipe', 'pipe']
    });

    activeStream.processes.set(destination.id, process);
    activeStream.destinations.set(destination.id, { status: 'connecting', viewerCount: 0 });

    // Handle stdout (progress info)
    process.stdout?.on('data', (data) => {
      // Parse FFmpeg output for stats if needed
    });

    // Handle stderr (FFmpeg logs here)
    process.stderr?.on('data', (data) => {
      const output = data.toString();

      // Check for successful connection
      if (output.includes('Output #0')) {
        activeStream.destinations.set(destination.id, {
          status: 'live',
          viewerCount: 0
        });
        this.emitToUser(activeStream.streamKey, 'destination:live', {
          destinationId: destination.id,
          platform: destination.platform,
          name: destination.name
        });
        console.log(`[StreamManager] Connected to ${destination.platform}: ${destination.name}`);
      }

      // Check for errors
      if (output.includes('Error') || output.includes('error')) {
        console.error(`[StreamManager] FFmpeg error for ${destination.name}:`, output);
      }
    });

    process.on('error', (error) => {
      console.error(`[StreamManager] Process error for ${destination.name}:`, error);
      activeStream.destinations.set(destination.id, { status: 'error', viewerCount: 0 });
      this.emitToUser(activeStream.streamKey, 'destination:error', {
        destinationId: destination.id,
        platform: destination.platform,
        error: error.message
      });
    });

    process.on('close', (code) => {
      console.log(`[StreamManager] Process closed for ${destination.name} with code ${code}`);
      activeStream.processes.delete(destination.id);

      if (code !== 0 && code !== null) {
        activeStream.destinations.set(destination.id, { status: 'error', viewerCount: 0 });
        this.emitToUser(activeStream.streamKey, 'destination:error', {
          destinationId: destination.id,
          platform: destination.platform,
          error: `Process exited with code ${code}`
        });
      } else {
        activeStream.destinations.set(destination.id, { status: 'ended', viewerCount: 0 });
        this.emitToUser(activeStream.streamKey, 'destination:ended', {
          destinationId: destination.id,
          platform: destination.platform
        });
      }
    });
  }

  async stopStream(userId: string): Promise<void> {
    const activeStream = this.activeStreams.get(userId);
    if (!activeStream) {
      console.log(`[StreamManager] No active stream for user ${userId}`);
      return;
    }

    console.log(`[StreamManager] Stopping stream for user ${userId}`);

    // Kill all FFmpeg processes
    for (const [destId, process] of activeStream.processes) {
      process.kill('SIGTERM');
    }

    // Update database
    await query(
      `UPDATE stream_events SET status = 'ended', ended_at = NOW() WHERE id = $1`,
      [activeStream.eventId]
    );

    // Emit stream ended event
    this.emitToUser(activeStream.streamKey, 'stream:ended', {
      eventId: activeStream.eventId,
      duration: Date.now() - activeStream.startedAt.getTime()
    });

    // Clean up
    this.activeStreams.delete(userId);
  }

  async stopDestination(userId: string, destinationId: string): Promise<void> {
    const activeStream = this.activeStreams.get(userId);
    if (!activeStream) return;

    const process = activeStream.processes.get(destinationId);
    if (process) {
      process.kill('SIGTERM');
      activeStream.processes.delete(destinationId);
    }
  }

  getStreamStatus(userId: string): any {
    const activeStream = this.activeStreams.get(userId);
    if (!activeStream) {
      return { isLive: false };
    }

    return {
      isLive: true,
      eventId: activeStream.eventId,
      startedAt: activeStream.startedAt,
      destinations: Array.from(activeStream.destinations.entries()).map(([id, info]) => ({
        id,
        ...info
      }))
    };
  }

  private emitToUser(streamKey: string, event: string, data: any): void {
    this.io.to(`stream:${streamKey}`).emit(event, data);
  }
}
