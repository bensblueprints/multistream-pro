# MultiStream Pro - Complete Implementation Guide

## Overview

This document provides a comprehensive blueprint for building a self-hosted multistreaming platform similar to Restream.io. The application will allow users to stream to multiple platforms (YouTube, Twitch, Rumble, Facebook) simultaneously from a single RTMP input.

---

## Table of Contents

1. [Core Architecture](#core-architecture)
2. [Feature Matrix](#feature-matrix)
3. [Phase 1 Features (MVP)](#phase-1-features-mvp)
4. [Phase 2 Features (Future)](#phase-2-features-future)
5. [Technical Stack](#technical-stack)
6. [Platform Integration Details](#platform-integration-details)
7. [Database Schema](#database-schema)
8. [API Endpoints](#api-endpoints)
9. [RTMP Server Implementation](#rtmp-server-implementation)
10. [Chat Aggregation System](#chat-aggregation-system)
11. [Frontend Components](#frontend-components)
12. [Deployment Architecture](#deployment-architecture)
13. [Development Roadmap](#development-roadmap)

---

## Core Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           USER'S OBS/ENCODER                            │
│                    (Sends RTMP stream to our server)                    │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
                                ▼ RTMP Ingest
┌─────────────────────────────────────────────────────────────────────────┐
│                         RTMP INGEST SERVER                              │
│                    (Node-Media-Server / nginx-rtmp)                     │
│                                                                         │
│  • Receives single RTMP stream from user                               │
│  • Validates stream key                                                │
│  • Triggers transcoding if needed                                      │
│  • Distributes to multiple destinations                                │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                       STREAM DISTRIBUTION LAYER                         │
│                          (FFmpeg Workers)                               │
│                                                                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐               │
│  │ YouTube  │  │  Twitch  │  │  Rumble  │  │ Facebook │               │
│  │  Worker  │  │  Worker  │  │  Worker  │  │  Worker  │               │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘               │
└─────────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                        DESTINATION PLATFORMS                            │
│                                                                         │
│    YouTube Live    Twitch.tv    Rumble.com    Facebook Live            │
│    RTMP Ingest     RTMP Ingest  RTMP Ingest   RTMP Ingest             │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Feature Matrix

### Restream.io Features Analysis

| Feature | Free | Standard ($16/mo) | Professional ($39/mo) | Business ($199/mo) |
|---------|------|-------------------|----------------------|-------------------|
| **Simultaneous Channels** | 2 | 3 | 5 | 8 |
| **Video Quality** | 4K | 4K | 4K | 4K |
| **Cross-platform Chat** | Yes | Yes | Yes | Yes |
| **Cloud Recordings** | No | Unlimited | Unlimited | Unlimited |
| **Recording Length** | - | 6 hrs | 10 hrs | 10 hrs |
| **Recording Storage** | - | 15 days | 15 days | 30 days |
| **Studio Participants** | 6 | 10 | 10 | 10 |
| **Studio Quality** | 720p | 720p | 1080p | 1080p |
| **Custom RTMP** | No | Yes | Yes | Yes |
| **SRT Ingest** | No | No | No | Yes |
| **Team Seats** | 1 | 1 | 2 | 2 |
| **Backup Stream** | No | No | No | Yes |

---

## Phase 1 Features (MVP)

### Core Functionality
1. **RTMP Ingest Server**
   - Accept incoming RTMP streams
   - Stream key authentication
   - Multiple ingest servers (auto-detect best)

2. **Multi-destination Streaming**
   - YouTube Live
   - Twitch
   - Rumble
   - Facebook Live

3. **User Dashboard**
   - Add/remove streaming destinations
   - View stream status (live/offline)
   - Stream health monitoring
   - Start/stop individual destinations

4. **Authentication System**
   - User registration/login
   - OAuth integration for platforms
   - Stream key generation

5. **Basic Analytics**
   - Live viewer count (aggregated)
   - Stream duration
   - Bitrate monitoring

---

## Phase 2 Features (Future)

1. **Browser-based Studio**
   - WebRTC-based streaming
   - Guest invitations
   - Screen sharing
   - Overlays and graphics

2. **Chat Aggregation**
   - Unified chat from all platforms
   - Send messages to all platforms
   - Chat overlay for OBS

3. **Cloud Recording**
   - Record streams to cloud storage
   - Download recordings
   - Video transcription

4. **Scheduled Streams**
   - Schedule future streams
   - Pre-recorded video streaming
   - Looping content

5. **Advanced Integrations**
   - TikTok Live
   - LinkedIn Live
   - Instagram Live
   - Kick
   - X (Twitter)

6. **Team Features**
   - Multiple team members
   - Role-based permissions
   - Workspaces

---

## Technical Stack

### Backend
```
┌────────────────────────────────────────────────────┐
│                    BACKEND STACK                   │
├────────────────────────────────────────────────────┤
│  Runtime:        Node.js 20+ / Bun                │
│  Framework:      Express.js / Fastify             │
│  Database:       PostgreSQL (Neon)                │
│  Cache:          Redis                            │
│  RTMP Server:    Node-Media-Server                │
│  Transcoding:    FFmpeg                           │
│  WebSockets:     Socket.io                        │
│  Auth:           Passport.js + JWT                │
│  Queue:          Bull / BullMQ                    │
└────────────────────────────────────────────────────┘
```

### Frontend
```
┌────────────────────────────────────────────────────┐
│                   FRONTEND STACK                   │
├────────────────────────────────────────────────────┤
│  Framework:      Next.js 14+ (App Router)         │
│  UI Library:     React 18+                        │
│  Styling:        Tailwind CSS                     │
│  State:          Zustand / React Query            │
│  Video Player:   Video.js / HLS.js               │
│  Real-time:      Socket.io-client                 │
│  Forms:          React Hook Form + Zod            │
└────────────────────────────────────────────────────┘
```

### Infrastructure
```
┌────────────────────────────────────────────────────┐
│                  INFRASTRUCTURE                    │
├────────────────────────────────────────────────────┤
│  Hosting:        Netlify (Frontend)               │
│                  Railway/Render (Backend)         │
│                  DigitalOcean (RTMP Server)       │
│  Database:       Neon PostgreSQL                  │
│  Storage:        Cloudflare R2 / S3               │
│  CDN:            Cloudflare                       │
│  Monitoring:     Grafana + Prometheus             │
└────────────────────────────────────────────────────┘
```

---

## Platform Integration Details

### 1. YouTube Live

**OAuth Scopes Required:**
```
https://www.googleapis.com/auth/youtube
https://www.googleapis.com/auth/youtube.force-ssl
```

**RTMP Endpoint:**
```
rtmp://a.rtmp.youtube.com/live2/{stream_key}
```

**API Integration:**
```javascript
// Create live broadcast
POST https://www.googleapis.com/youtube/v3/liveBroadcasts
{
  "snippet": {
    "title": "Stream Title",
    "scheduledStartTime": "2024-01-01T00:00:00.000Z"
  },
  "status": {
    "privacyStatus": "public"
  }
}

// Create live stream
POST https://www.googleapis.com/youtube/v3/liveStreams
{
  "snippet": {
    "title": "Stream"
  },
  "cdn": {
    "frameRate": "60fps",
    "ingestionType": "rtmp",
    "resolution": "1080p"
  }
}

// Bind stream to broadcast
POST https://www.googleapis.com/youtube/v3/liveBroadcasts/bind
```

**Chat API:**
```javascript
// Get live chat messages
GET https://www.googleapis.com/youtube/v3/liveChat/messages
?liveChatId={chatId}&part=snippet,authorDetails

// Send chat message
POST https://www.googleapis.com/youtube/v3/liveChat/messages
{
  "snippet": {
    "liveChatId": "{chatId}",
    "type": "textMessageEvent",
    "textMessageDetails": {
      "messageText": "Hello!"
    }
  }
}
```

---

### 2. Twitch

**OAuth Scopes Required:**
```
channel:manage:broadcast
channel:read:stream_key
chat:read
chat:edit
```

**RTMP Endpoint:**
```
rtmp://live.twitch.tv/app/{stream_key}
```

**API Integration:**
```javascript
// Get stream key
GET https://api.twitch.tv/helix/streams/key
Headers: {
  "Authorization": "Bearer {access_token}",
  "Client-Id": "{client_id}"
}

// Update stream info
PATCH https://api.twitch.tv/helix/channels
{
  "broadcaster_id": "{user_id}",
  "title": "Stream Title",
  "game_id": "12345"
}

// Get live stream info
GET https://api.twitch.tv/helix/streams?user_id={user_id}
```

**Chat Integration (IRC/WebSocket):**
```javascript
// Connect to Twitch IRC
wss://irc-ws.chat.twitch.tv:443

// Authentication
PASS oauth:{access_token}
NICK {username}
JOIN #{channel}

// Send message
PRIVMSG #{channel} :Hello!
```

---

### 3. Rumble

**RTMP Endpoint:**
```
rtmp://live.rumble.com/live/{stream_key}
```

**API Notes:**
- Rumble has limited public API
- Stream key obtained from dashboard
- Manual OAuth not available (use stored credentials)

**Integration Approach:**
```javascript
// Store user's Rumble stream key
const rumbleConfig = {
  rtmpUrl: "rtmp://live.rumble.com/live",
  streamKey: "{user_stored_key}"
};
```

---

### 4. Facebook Live

**OAuth Scopes Required:**
```
publish_video
pages_read_engagement
pages_manage_posts
```

**RTMP Endpoint:**
```
rtmps://live-api-s.facebook.com:443/rtmp/{stream_key}
```

**API Integration:**
```javascript
// Create live video (User Profile)
POST https://graph.facebook.com/v18.0/me/live_videos
{
  "title": "Stream Title",
  "description": "Description",
  "status": "LIVE_NOW"
}

// Create live video (Page)
POST https://graph.facebook.com/v18.0/{page_id}/live_videos
{
  "title": "Stream Title",
  "status": "LIVE_NOW"
}

// Response contains stream_url and secure_stream_url
```

**Chat Integration:**
```javascript
// Get live video comments
GET https://graph.facebook.com/v18.0/{video_id}/comments
?fields=from,message,created_time

// Post comment
POST https://graph.facebook.com/v18.0/{video_id}/comments
{
  "message": "Hello!"
}
```

---

## Database Schema

```sql
-- Users table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    name VARCHAR(255),
    avatar_url TEXT,
    stream_key VARCHAR(64) UNIQUE NOT NULL,
    plan VARCHAR(50) DEFAULT 'free',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Platform connections (OAuth tokens)
CREATE TABLE platform_connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    platform VARCHAR(50) NOT NULL, -- 'youtube', 'twitch', 'rumble', 'facebook'
    platform_user_id VARCHAR(255),
    platform_username VARCHAR(255),
    access_token TEXT,
    refresh_token TEXT,
    token_expires_at TIMESTAMP,
    stream_key TEXT, -- For platforms without OAuth
    rtmp_url TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, platform, platform_user_id)
);

-- Stream destinations (channels to stream to)
CREATE TABLE stream_destinations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    connection_id UUID REFERENCES platform_connections(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    platform VARCHAR(50) NOT NULL,
    rtmp_url TEXT NOT NULL,
    stream_key TEXT NOT NULL,
    is_enabled BOOLEAN DEFAULT true,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Stream events (live streams)
CREATE TABLE stream_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255),
    description TEXT,
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'live', 'ended', 'failed'
    scheduled_for TIMESTAMP,
    started_at TIMESTAMP,
    ended_at TIMESTAMP,
    thumbnail_url TEXT,
    recording_url TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Stream event destinations (many-to-many)
CREATE TABLE stream_event_destinations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID REFERENCES stream_events(id) ON DELETE CASCADE,
    destination_id UUID REFERENCES stream_destinations(id) ON DELETE CASCADE,
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'connecting', 'live', 'error', 'ended'
    external_stream_id VARCHAR(255), -- Platform's stream/broadcast ID
    external_url TEXT, -- Link to watch on platform
    viewer_count INTEGER DEFAULT 0,
    error_message TEXT,
    started_at TIMESTAMP,
    ended_at TIMESTAMP,
    UNIQUE(event_id, destination_id)
);

-- Chat messages (aggregated)
CREATE TABLE chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID REFERENCES stream_events(id) ON DELETE CASCADE,
    platform VARCHAR(50) NOT NULL,
    platform_message_id VARCHAR(255),
    author_id VARCHAR(255),
    author_name VARCHAR(255),
    author_avatar TEXT,
    message TEXT NOT NULL,
    is_moderator BOOLEAN DEFAULT false,
    is_subscriber BOOLEAN DEFAULT false,
    timestamp TIMESTAMP DEFAULT NOW(),
    UNIQUE(event_id, platform, platform_message_id)
);

-- Stream analytics
CREATE TABLE stream_analytics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID REFERENCES stream_events(id) ON DELETE CASCADE,
    timestamp TIMESTAMP DEFAULT NOW(),
    total_viewers INTEGER DEFAULT 0,
    peak_viewers INTEGER DEFAULT 0,
    chat_messages_count INTEGER DEFAULT 0,
    bitrate INTEGER,
    fps DECIMAL(5,2),
    resolution VARCHAR(20)
);

-- Indexes
CREATE INDEX idx_platform_connections_user ON platform_connections(user_id);
CREATE INDEX idx_stream_destinations_user ON stream_destinations(user_id);
CREATE INDEX idx_stream_events_user ON stream_events(user_id);
CREATE INDEX idx_stream_events_status ON stream_events(status);
CREATE INDEX idx_chat_messages_event ON chat_messages(event_id);
CREATE INDEX idx_chat_messages_timestamp ON chat_messages(timestamp);
```

---

## API Endpoints

### Authentication
```
POST   /api/auth/register          - Register new user
POST   /api/auth/login             - Login user
POST   /api/auth/logout            - Logout user
POST   /api/auth/refresh           - Refresh access token
GET    /api/auth/me                - Get current user
```

### Platform Connections
```
GET    /api/platforms              - List supported platforms
GET    /api/connections            - List user's platform connections
POST   /api/connections            - Add new connection (OAuth or manual)
DELETE /api/connections/:id        - Remove connection
GET    /api/connections/:platform/oauth  - Start OAuth flow
GET    /api/connections/:platform/callback - OAuth callback
```

### Stream Destinations
```
GET    /api/destinations           - List user's stream destinations
POST   /api/destinations           - Add new destination
PATCH  /api/destinations/:id       - Update destination
DELETE /api/destinations/:id       - Delete destination
POST   /api/destinations/:id/test  - Test destination connection
```

### Streaming
```
GET    /api/stream/key             - Get user's stream key
POST   /api/stream/key/regenerate  - Regenerate stream key
GET    /api/stream/status          - Get current stream status
POST   /api/stream/start           - Start streaming to destinations
POST   /api/stream/stop            - Stop streaming
GET    /api/stream/health          - Get stream health metrics
```

### Events
```
GET    /api/events                 - List user's stream events
GET    /api/events/:id             - Get event details
POST   /api/events                 - Create scheduled event
PATCH  /api/events/:id             - Update event
DELETE /api/events/:id             - Delete event
```

### Chat
```
GET    /api/chat/:eventId          - Get chat messages (WebSocket preferred)
POST   /api/chat/:eventId          - Send message to all platforms
GET    /api/chat/:eventId/embed    - Get embeddable chat URL
```

### Analytics
```
GET    /api/analytics/live         - Get live stream analytics
GET    /api/analytics/history      - Get historical analytics
GET    /api/analytics/events/:id   - Get event-specific analytics
```

---

## RTMP Server Implementation

### Using Node-Media-Server

```javascript
// server/rtmp/index.js
const NodeMediaServer = require('node-media-server');
const { validateStreamKey, onStreamStart, onStreamEnd } = require('./handlers');

const config = {
  rtmp: {
    port: 1935,
    chunk_size: 60000,
    gop_cache: true,
    ping: 30,
    ping_timeout: 60
  },
  http: {
    port: 8000,
    allow_origin: '*',
    mediaroot: './media'
  },
  trans: {
    ffmpeg: '/usr/bin/ffmpeg',
    tasks: [
      {
        app: 'live',
        hls: true,
        hlsFlags: '[hls_time=2:hls_list_size=3:hls_flags=delete_segments]',
        dash: true,
        dashFlags: '[f=dash:window_size=3:extra_window_size=5]'
      }
    ]
  }
};

const nms = new NodeMediaServer(config);

// Validate stream key on publish
nms.on('prePublish', async (id, StreamPath, args) => {
  const session = nms.getSession(id);
  const streamKey = StreamPath.split('/').pop();

  const isValid = await validateStreamKey(streamKey);
  if (!isValid) {
    session.reject();
    return;
  }

  // Store session for later use
  session.streamKey = streamKey;
});

// Handle stream start
nms.on('postPublish', async (id, StreamPath, args) => {
  const session = nms.getSession(id);
  await onStreamStart(session.streamKey, id);
});

// Handle stream end
nms.on('donePublish', async (id, StreamPath, args) => {
  const session = nms.getSession(id);
  await onStreamEnd(session.streamKey, id);
});

nms.run();
```

### FFmpeg Multistream Worker

```javascript
// server/workers/multistream.js
const { spawn } = require('child_process');
const { EventEmitter } = require('events');

class MultistreamWorker extends EventEmitter {
  constructor(inputUrl, destinations) {
    super();
    this.inputUrl = inputUrl;
    this.destinations = destinations;
    this.processes = new Map();
  }

  start() {
    for (const dest of this.destinations) {
      this.startDestination(dest);
    }
  }

  startDestination(destination) {
    const { id, rtmpUrl, streamKey } = destination;
    const outputUrl = `${rtmpUrl}/${streamKey}`;

    const args = [
      '-i', this.inputUrl,
      '-c:v', 'copy',
      '-c:a', 'copy',
      '-f', 'flv',
      '-flvflags', 'no_duration_filesize',
      outputUrl
    ];

    const process = spawn('ffmpeg', args);

    process.stderr.on('data', (data) => {
      const output = data.toString();
      // Parse FFmpeg output for stats
      if (output.includes('frame=')) {
        this.emit('stats', { destinationId: id, output });
      }
    });

    process.on('error', (error) => {
      this.emit('error', { destinationId: id, error });
    });

    process.on('close', (code) => {
      this.emit('close', { destinationId: id, code });
      this.processes.delete(id);
    });

    this.processes.set(id, process);
    this.emit('started', { destinationId: id });
  }

  stopDestination(destinationId) {
    const process = this.processes.get(destinationId);
    if (process) {
      process.kill('SIGTERM');
      this.processes.delete(destinationId);
    }
  }

  stopAll() {
    for (const [id, process] of this.processes) {
      process.kill('SIGTERM');
    }
    this.processes.clear();
  }
}

module.exports = MultistreamWorker;
```

---

## Chat Aggregation System

### WebSocket Chat Server

```javascript
// server/chat/index.js
const { Server } = require('socket.io');
const { YouTubeChatClient } = require('./youtube');
const { TwitchChatClient } = require('./twitch');
const { FacebookChatClient } = require('./facebook');

class ChatAggregator {
  constructor(io) {
    this.io = io;
    this.clients = new Map();
    this.rooms = new Map();
  }

  async startForEvent(eventId, destinations) {
    const room = `event:${eventId}`;
    const clients = [];

    for (const dest of destinations) {
      let client;

      switch (dest.platform) {
        case 'youtube':
          client = new YouTubeChatClient(dest.credentials);
          break;
        case 'twitch':
          client = new TwitchChatClient(dest.credentials);
          break;
        case 'facebook':
          client = new FacebookChatClient(dest.credentials);
          break;
      }

      if (client) {
        client.on('message', (message) => {
          this.handleMessage(eventId, dest.platform, message);
        });

        await client.connect();
        clients.push(client);
      }
    }

    this.rooms.set(eventId, { room, clients });
  }

  handleMessage(eventId, platform, message) {
    const room = `event:${eventId}`;

    const normalizedMessage = {
      id: message.id,
      platform,
      author: {
        id: message.authorId,
        name: message.authorName,
        avatar: message.authorAvatar,
        isModerator: message.isModerator,
        isSubscriber: message.isSubscriber
      },
      text: message.text,
      timestamp: new Date().toISOString()
    };

    // Save to database
    this.saveMessage(eventId, normalizedMessage);

    // Broadcast to connected clients
    this.io.to(room).emit('chat:message', normalizedMessage);
  }

  async sendMessage(eventId, text) {
    const roomData = this.rooms.get(eventId);
    if (!roomData) return;

    for (const client of roomData.clients) {
      try {
        await client.sendMessage(text);
      } catch (error) {
        console.error(`Failed to send to ${client.platform}:`, error);
      }
    }
  }

  stopForEvent(eventId) {
    const roomData = this.rooms.get(eventId);
    if (!roomData) return;

    for (const client of roomData.clients) {
      client.disconnect();
    }

    this.rooms.delete(eventId);
  }
}

module.exports = ChatAggregator;
```

### Twitch IRC Client

```javascript
// server/chat/twitch.js
const WebSocket = require('ws');
const { EventEmitter } = require('events');

class TwitchChatClient extends EventEmitter {
  constructor(credentials) {
    super();
    this.credentials = credentials;
    this.ws = null;
    this.platform = 'twitch';
  }

  async connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');

      this.ws.on('open', () => {
        // Authenticate
        this.ws.send(`PASS oauth:${this.credentials.accessToken}`);
        this.ws.send(`NICK ${this.credentials.username}`);
        this.ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
        this.ws.send(`JOIN #${this.credentials.channel}`);
        resolve();
      });

      this.ws.on('message', (data) => {
        this.handleMessage(data.toString());
      });

      this.ws.on('error', reject);
    });
  }

  handleMessage(raw) {
    // Parse IRC message
    if (raw.includes('PRIVMSG')) {
      const parsed = this.parsePrivMsg(raw);
      if (parsed) {
        this.emit('message', parsed);
      }
    } else if (raw.startsWith('PING')) {
      this.ws.send('PONG :tmi.twitch.tv');
    }
  }

  parsePrivMsg(raw) {
    const tagMatch = raw.match(/@([^ ]+)/);
    const msgMatch = raw.match(/PRIVMSG #\w+ :(.+)/);

    if (!tagMatch || !msgMatch) return null;

    const tags = Object.fromEntries(
      tagMatch[1].split(';').map(t => t.split('='))
    );

    return {
      id: tags['id'],
      authorId: tags['user-id'],
      authorName: tags['display-name'],
      authorAvatar: null,
      isModerator: tags['mod'] === '1',
      isSubscriber: tags['subscriber'] === '1',
      text: msgMatch[1].trim()
    };
  }

  async sendMessage(text) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(`PRIVMSG #${this.credentials.channel} :${text}`);
    }
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

module.exports = { TwitchChatClient };
```

---

## Frontend Components

### Dashboard Layout

```jsx
// app/dashboard/page.tsx
'use client';

import { useState } from 'react';
import { StreamStatus } from '@/components/StreamStatus';
import { DestinationsList } from '@/components/DestinationsList';
import { ChatPanel } from '@/components/ChatPanel';
import { AnalyticsPanel } from '@/components/AnalyticsPanel';
import { StreamControls } from '@/components/StreamControls';

export default function Dashboard() {
  const [isLive, setIsLive] = useState(false);
  const [activeEvent, setActiveEvent] = useState(null);

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <nav className="border-b border-gray-800 px-6 py-4">
        <h1 className="text-xl font-bold">MultiStream Pro</h1>
      </nav>

      <main className="p-6">
        <div className="grid grid-cols-12 gap-6">
          {/* Stream Status & Controls */}
          <div className="col-span-8">
            <StreamStatus isLive={isLive} />
            <StreamControls
              isLive={isLive}
              onStart={() => setIsLive(true)}
              onStop={() => setIsLive(false)}
            />
            <DestinationsList />
          </div>

          {/* Sidebar */}
          <div className="col-span-4 space-y-6">
            <ChatPanel eventId={activeEvent?.id} />
            <AnalyticsPanel eventId={activeEvent?.id} />
          </div>
        </div>
      </main>
    </div>
  );
}
```

### Stream Key Display Component

```jsx
// components/StreamKeyDisplay.tsx
'use client';

import { useState } from 'react';
import { Copy, Eye, EyeOff, RefreshCw } from 'lucide-react';

export function StreamKeyDisplay({ streamKey, rtmpUrl, onRegenerate }) {
  const [showKey, setShowKey] = useState(false);
  const [copied, setCopied] = useState(false);

  const copyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-gray-800 rounded-lg p-6">
      <h3 className="text-lg font-semibold mb-4">Stream Settings</h3>

      {/* RTMP URL */}
      <div className="mb-4">
        <label className="block text-sm text-gray-400 mb-2">
          Server URL
        </label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={rtmpUrl}
            className="flex-1 bg-gray-700 rounded px-3 py-2 text-sm"
          />
          <button
            onClick={() => copyToClipboard(rtmpUrl)}
            className="p-2 hover:bg-gray-700 rounded"
          >
            <Copy className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Stream Key */}
      <div className="mb-4">
        <label className="block text-sm text-gray-400 mb-2">
          Stream Key
        </label>
        <div className="flex items-center gap-2">
          <input
            type={showKey ? 'text' : 'password'}
            readOnly
            value={streamKey}
            className="flex-1 bg-gray-700 rounded px-3 py-2 text-sm font-mono"
          />
          <button
            onClick={() => setShowKey(!showKey)}
            className="p-2 hover:bg-gray-700 rounded"
          >
            {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
          <button
            onClick={() => copyToClipboard(streamKey)}
            className="p-2 hover:bg-gray-700 rounded"
          >
            <Copy className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Regenerate Button */}
      <button
        onClick={onRegenerate}
        className="flex items-center gap-2 text-sm text-blue-400 hover:text-blue-300"
      >
        <RefreshCw className="w-4 h-4" />
        Regenerate Stream Key
      </button>

      {/* Warning */}
      <p className="mt-4 text-xs text-gray-500">
        Never share your stream key. Anyone with this key can stream to your channels.
      </p>
    </div>
  );
}
```

### Destinations List Component

```jsx
// components/DestinationsList.tsx
'use client';

import { useState } from 'react';
import { Youtube, Twitch, Facebook } from 'lucide-react';
import { Switch } from '@/components/ui/switch';

const platformIcons = {
  youtube: Youtube,
  twitch: Twitch,
  facebook: Facebook,
  rumble: () => <span className="font-bold text-green-500">R</span>
};

const platformColors = {
  youtube: 'text-red-500',
  twitch: 'text-purple-500',
  facebook: 'text-blue-500',
  rumble: 'text-green-500'
};

export function DestinationsList({ destinations, onToggle, onRemove }) {
  return (
    <div className="bg-gray-800 rounded-lg p-6 mt-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Streaming Destinations</h3>
        <button className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm">
          Add Destination
        </button>
      </div>

      <div className="space-y-3">
        {destinations.map((dest) => {
          const Icon = platformIcons[dest.platform];
          const color = platformColors[dest.platform];

          return (
            <div
              key={dest.id}
              className="flex items-center justify-between p-4 bg-gray-700 rounded-lg"
            >
              <div className="flex items-center gap-4">
                <div className={`${color}`}>
                  <Icon className="w-6 h-6" />
                </div>
                <div>
                  <p className="font-medium">{dest.name}</p>
                  <p className="text-sm text-gray-400">{dest.platform}</p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                {dest.status === 'live' && (
                  <span className="flex items-center gap-2 text-sm">
                    <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                    {dest.viewerCount} viewers
                  </span>
                )}

                <Switch
                  checked={dest.isEnabled}
                  onCheckedChange={() => onToggle(dest.id)}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
```

---

## Deployment Architecture

### Production Setup

```yaml
# docker-compose.yml
version: '3.8'

services:
  # Main API Server
  api:
    build: ./server
    ports:
      - "3001:3001"
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - REDIS_URL=${REDIS_URL}
      - JWT_SECRET=${JWT_SECRET}
    depends_on:
      - redis

  # RTMP Ingest Server
  rtmp:
    build: ./rtmp-server
    ports:
      - "1935:1935"
      - "8000:8000"
    volumes:
      - ./media:/app/media
    environment:
      - API_URL=http://api:3001

  # FFmpeg Workers (can scale)
  ffmpeg-worker:
    build: ./workers/ffmpeg
    deploy:
      replicas: 2
    environment:
      - REDIS_URL=${REDIS_URL}

  # Chat Aggregator
  chat:
    build: ./services/chat
    ports:
      - "3002:3002"
    environment:
      - REDIS_URL=${REDIS_URL}

  # Redis for queues and pub/sub
  redis:
    image: redis:alpine
    ports:
      - "6379:6379"
    volumes:
      - redis-data:/data

volumes:
  redis-data:
```

### Server Requirements

**RTMP Server (DigitalOcean/Vultr)**
- Minimum: 2 CPU, 4GB RAM, 100Mbps network
- Recommended: 4 CPU, 8GB RAM, 1Gbps network
- Storage: SSD with enough space for temporary recordings

**API Server**
- Railway/Render: Standard instance
- Or DigitalOcean: 2 CPU, 2GB RAM

**Database**
- Neon PostgreSQL (already have)
- Connection pooling enabled

---

## Development Roadmap

### Phase 1: MVP (Weeks 1-4)

**Week 1: Foundation**
- [ ] Project setup (Next.js + Express)
- [ ] Database schema implementation
- [ ] User authentication system
- [ ] Basic dashboard UI

**Week 2: RTMP Server**
- [ ] Node-Media-Server setup
- [ ] Stream key validation
- [ ] Basic FFmpeg multistreaming
- [ ] Stream status monitoring

**Week 3: Platform Integrations**
- [ ] YouTube OAuth + streaming
- [ ] Twitch OAuth + streaming
- [ ] Facebook OAuth + streaming
- [ ] Rumble manual key setup

**Week 4: Polish & Deploy**
- [ ] Stream health monitoring
- [ ] Error handling
- [ ] Basic analytics
- [ ] Production deployment

### Phase 2: Enhanced Features (Weeks 5-8)

**Week 5-6: Chat System**
- [ ] Chat aggregation backend
- [ ] WebSocket integration
- [ ] Chat UI components
- [ ] Send to all platforms

**Week 7-8: Advanced Features**
- [ ] Cloud recording
- [ ] Scheduled streams
- [ ] Stream backup
- [ ] Team features

### Phase 3: Browser Studio (Weeks 9-12)

- [ ] WebRTC implementation
- [ ] Guest invitations
- [ ] Screen sharing
- [ ] Overlays and graphics
- [ ] Pre-recorded video streaming

---

## Environment Variables

```env
# Database
DATABASE_URL=postgresql://user:pass@host:5432/db

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-super-secret-jwt-key
JWT_EXPIRES_IN=7d

# RTMP Server
RTMP_HOST=rtmp.yourdomain.com
RTMP_PORT=1935

# YouTube OAuth
YOUTUBE_CLIENT_ID=xxx
YOUTUBE_CLIENT_SECRET=xxx
YOUTUBE_REDIRECT_URI=https://yourdomain.com/api/connections/youtube/callback

# Twitch OAuth
TWITCH_CLIENT_ID=xxx
TWITCH_CLIENT_SECRET=xxx
TWITCH_REDIRECT_URI=https://yourdomain.com/api/connections/twitch/callback

# Facebook OAuth
FACEBOOK_APP_ID=xxx
FACEBOOK_APP_SECRET=xxx
FACEBOOK_REDIRECT_URI=https://yourdomain.com/api/connections/facebook/callback

# Storage (for recordings)
S3_BUCKET=multistream-recordings
S3_REGION=us-east-1
S3_ACCESS_KEY=xxx
S3_SECRET_KEY=xxx

# Airwallex (for payments)
AIRWALLEX_CLIENT_ID=VBU4oeFdS_Of60Y-ZK5bmg
AIRWALLEX_API_KEY=79e1f2c28f844cacbf445e7189c4ca9c66d0bd096e187a980549b8a049d89956e6cfad686023912eb4f9ab9ad222457d
```

---

## Quick Start Commands

```bash
# Clone and setup
git clone https://github.com/bensblueprints/multistream-pro.git
cd multistream-pro

# Install dependencies
npm install

# Setup database
npm run db:migrate

# Start development
npm run dev

# Start RTMP server
npm run rtmp:start

# Start workers
npm run workers:start
```

---

## Resources & References

- [Node-Media-Server Documentation](https://github.com/illuspas/Node-Media-Server)
- [FFmpeg Streaming Guide](https://trac.ffmpeg.org/wiki/StreamingGuide)
- [YouTube Live Streaming API](https://developers.google.com/youtube/v3/live/getting-started)
- [Twitch API Reference](https://dev.twitch.tv/docs/api/reference)
- [Facebook Live API](https://developers.facebook.com/docs/live-video-api)
- [WebRTC for Browser Streaming](https://webrtc.org/)

---

## Support

For issues or questions, contact: Ben@JustFeatured.com

---

*Last Updated: February 2026*
*Version: 1.0.0*
