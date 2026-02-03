import { neon } from '@neondatabase/serverless';
import dotenv from 'dotenv';

dotenv.config({ path: '../../.env' });

const sql = neon(process.env.DATABASE_URL || '');

async function migrate() {
  console.log('Running database migrations...');

  try {
    // Users table
    await sql`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        name VARCHAR(255),
        avatar_url TEXT,
        stream_key VARCHAR(64) UNIQUE NOT NULL,
        plan VARCHAR(50) DEFAULT 'free',
        max_destinations INTEGER DEFAULT 2,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `;
    console.log('Created users table');

    // Platform connections (OAuth tokens)
    await sql`
      CREATE TABLE IF NOT EXISTS platform_connections (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        platform VARCHAR(50) NOT NULL,
        platform_user_id VARCHAR(255),
        platform_username VARCHAR(255),
        access_token TEXT,
        refresh_token TEXT,
        token_expires_at TIMESTAMP,
        stream_key TEXT,
        rtmp_url TEXT,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        UNIQUE(user_id, platform, platform_user_id)
      )
    `;
    console.log('Created platform_connections table');

    // Stream destinations
    await sql`
      CREATE TABLE IF NOT EXISTS stream_destinations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        connection_id UUID REFERENCES platform_connections(id) ON DELETE SET NULL,
        name VARCHAR(255) NOT NULL,
        platform VARCHAR(50) NOT NULL,
        rtmp_url TEXT NOT NULL,
        stream_key TEXT NOT NULL,
        is_enabled BOOLEAN DEFAULT true,
        display_order INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `;
    console.log('Created stream_destinations table');

    // Stream events
    await sql`
      CREATE TABLE IF NOT EXISTS stream_events (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        title VARCHAR(255),
        description TEXT,
        status VARCHAR(50) DEFAULT 'pending',
        scheduled_for TIMESTAMP,
        started_at TIMESTAMP,
        ended_at TIMESTAMP,
        thumbnail_url TEXT,
        recording_url TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `;
    console.log('Created stream_events table');

    // Stream event destinations
    await sql`
      CREATE TABLE IF NOT EXISTS stream_event_destinations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        event_id UUID REFERENCES stream_events(id) ON DELETE CASCADE,
        destination_id UUID REFERENCES stream_destinations(id) ON DELETE CASCADE,
        status VARCHAR(50) DEFAULT 'pending',
        external_stream_id VARCHAR(255),
        external_url TEXT,
        viewer_count INTEGER DEFAULT 0,
        error_message TEXT,
        started_at TIMESTAMP,
        ended_at TIMESTAMP,
        UNIQUE(event_id, destination_id)
      )
    `;
    console.log('Created stream_event_destinations table');

    // Stream analytics
    await sql`
      CREATE TABLE IF NOT EXISTS stream_analytics (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        event_id UUID REFERENCES stream_events(id) ON DELETE CASCADE,
        timestamp TIMESTAMP DEFAULT NOW(),
        total_viewers INTEGER DEFAULT 0,
        peak_viewers INTEGER DEFAULT 0,
        chat_messages_count INTEGER DEFAULT 0,
        bitrate INTEGER,
        fps DECIMAL(5,2),
        resolution VARCHAR(20)
      )
    `;
    console.log('Created stream_analytics table');

    // Create indexes
    await sql`CREATE INDEX IF NOT EXISTS idx_platform_connections_user ON platform_connections(user_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_stream_destinations_user ON stream_destinations(user_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_stream_events_user ON stream_events(user_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_stream_events_status ON stream_events(status)`;
    console.log('Created indexes');

    console.log('All migrations completed successfully!');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

migrate();
