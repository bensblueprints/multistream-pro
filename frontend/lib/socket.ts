import { io, Socket } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

class SocketClient {
  private socket: Socket | null = null;
  private streamKey: string | null = null;

  connect() {
    if (this.socket?.connected) return;

    this.socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling']
    });

    this.socket.on('connect', () => {
      console.log('Socket connected');
      if (this.streamKey) {
        this.joinStream(this.streamKey);
      }
    });

    this.socket.on('disconnect', () => {
      console.log('Socket disconnected');
    });

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  joinStream(streamKey: string) {
    this.streamKey = streamKey;
    if (this.socket?.connected) {
      this.socket.emit('join:stream', streamKey);
    }
  }

  leaveStream(streamKey: string) {
    if (this.socket?.connected) {
      this.socket.emit('leave:stream', streamKey);
    }
    this.streamKey = null;
  }

  onStreamStarted(callback: (data: any) => void) {
    this.socket?.on('stream:started', callback);
    return () => this.socket?.off('stream:started', callback);
  }

  onStreamEnded(callback: (data: any) => void) {
    this.socket?.on('stream:ended', callback);
    return () => this.socket?.off('stream:ended', callback);
  }

  onStreamError(callback: (data: any) => void) {
    this.socket?.on('stream:error', callback);
    return () => this.socket?.off('stream:error', callback);
  }

  onDestinationLive(callback: (data: any) => void) {
    this.socket?.on('destination:live', callback);
    return () => this.socket?.off('destination:live', callback);
  }

  onDestinationEnded(callback: (data: any) => void) {
    this.socket?.on('destination:ended', callback);
    return () => this.socket?.off('destination:ended', callback);
  }

  onDestinationError(callback: (data: any) => void) {
    this.socket?.on('destination:error', callback);
    return () => this.socket?.off('destination:error', callback);
  }
}

export const socketClient = new SocketClient();
