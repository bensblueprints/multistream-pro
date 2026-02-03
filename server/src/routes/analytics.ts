import { Router, Request, Response } from 'express';
import { query, queryOne } from '../db';
import { asyncHandler, AppError } from '../middleware/errorHandler';

const router = Router();

// Get analytics summary with time range
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { range = '30d' } = req.query;

  // Parse range to days
  let days = 30;
  if (range === '7d') days = 7;
  else if (range === '90d') days = 90;

  // Get summary stats
  const summary = await queryOne(
    `SELECT
       COUNT(*) as total_streams,
       COALESCE(SUM(EXTRACT(EPOCH FROM (ended_at - started_at)) / 60), 0) as total_duration,
       COALESCE(AVG(EXTRACT(EPOCH FROM (ended_at - started_at)) / 60), 0) as avg_duration
     FROM stream_events
     WHERE user_id = $1 AND status = 'ended'
       AND started_at >= NOW() - INTERVAL '${days} days'`,
    [req.user!.id]
  );

  // Get peak viewers across all streams
  const peakViewers = await queryOne(
    `SELECT COALESCE(MAX(sa.peak_viewers), 0) as peak_viewers
     FROM stream_analytics sa
     JOIN stream_events se ON sa.event_id = se.id
     WHERE se.user_id = $1 AND se.started_at >= NOW() - INTERVAL '${days} days'`,
    [req.user!.id]
  );

  // Get stream events with destination breakdown
  const events = await query(
    `SELECT
       se.id,
       se.started_at,
       se.ended_at,
       EXTRACT(EPOCH FROM (se.ended_at - se.started_at)) / 60 as duration,
       (SELECT COALESCE(MAX(sa.peak_viewers), 0) FROM stream_analytics sa WHERE sa.event_id = se.id) as peak_viewers,
       (SELECT COALESCE(AVG(CASE WHEN sa.peak_viewers > 0 THEN sa.peak_viewers END), 0) FROM stream_analytics sa WHERE sa.event_id = se.id) as avg_viewers
     FROM stream_events se
     WHERE se.user_id = $1
       AND se.started_at >= NOW() - INTERVAL '${days} days'
     ORDER BY se.started_at DESC
     LIMIT 50`,
    [req.user!.id]
  );

  // Get destination breakdown for each event
  const streamsWithDests = await Promise.all(
    events.map(async (event: any) => {
      const destinations = await query(
        `SELECT sd.platform, sed.status, sed.viewer_count as peak_viewers
         FROM stream_event_destinations sed
         JOIN stream_destinations sd ON sed.destination_id = sd.id
         WHERE sed.event_id = $1`,
        [event.id]
      );

      return {
        id: event.id,
        startedAt: event.started_at,
        endedAt: event.ended_at,
        duration: Math.round(event.duration || 0),
        peakViewers: event.peak_viewers || 0,
        avgViewers: Math.round(event.avg_viewers || 0),
        destinations
      };
    })
  );

  // Calculate total viewers from stream events
  const totalViewers = streamsWithDests.reduce(
    (sum, s) => sum + (s.peakViewers || 0),
    0
  );

  res.json({
    totalStreams: parseInt((summary as any)?.total_streams || '0'),
    totalDuration: Math.round(parseFloat((summary as any)?.total_duration || '0')),
    avgDuration: Math.round(parseFloat((summary as any)?.avg_duration || '0')),
    totalViewers,
    peakViewers: (peakViewers as any)?.peak_viewers || 0,
    streams: streamsWithDests
  });
}));

// Get live analytics
router.get('/live', asyncHandler(async (req: Request, res: Response) => {
  // Get current live event
  const liveEvent = await queryOne(
    `SELECT * FROM stream_events
     WHERE user_id = $1 AND status = 'live'
     ORDER BY started_at DESC
     LIMIT 1`,
    [req.user!.id]
  );

  if (!liveEvent) {
    return res.json({
      isLive: false
    });
  }

  // Get latest analytics for the event
  const analytics = await queryOne(
    `SELECT * FROM stream_analytics
     WHERE event_id = $1
     ORDER BY timestamp DESC
     LIMIT 1`,
    [(liveEvent as any).id]
  );

  // Get destination statuses
  const destinations = await query(
    `SELECT sed.*, sd.name, sd.platform
     FROM stream_event_destinations sed
     JOIN stream_destinations sd ON sed.destination_id = sd.id
     WHERE sed.event_id = $1`,
    [(liveEvent as any).id]
  );

  // Calculate total viewers
  const totalViewers = destinations.reduce((sum: number, d: any) => sum + (d.viewer_count || 0), 0);

  res.json({
    isLive: true,
    event: liveEvent,
    analytics: {
      totalViewers,
      peakViewers: (analytics as any)?.peak_viewers || totalViewers,
      bitrate: (analytics as any)?.bitrate || 0,
      fps: (analytics as any)?.fps || 0,
      resolution: (analytics as any)?.resolution || 'unknown',
      chatMessages: (analytics as any)?.chat_messages_count || 0
    },
    destinations: destinations.map((d: any) => ({
      id: d.destination_id,
      name: d.name,
      platform: d.platform,
      status: d.status,
      viewerCount: d.viewer_count || 0
    }))
  });
}));

// Get historical analytics
router.get('/history', asyncHandler(async (req: Request, res: Response) => {
  const { startDate, endDate, limit = 30 } = req.query;

  let dateFilter = '';
  const params: any[] = [req.user!.id];

  if (startDate) {
    params.push(startDate);
    dateFilter += ` AND se.started_at >= $${params.length}`;
  }

  if (endDate) {
    params.push(endDate);
    dateFilter += ` AND se.started_at <= $${params.length}`;
  }

  params.push(limit);

  const events = await query(
    `SELECT
       se.id,
       se.title,
       se.started_at,
       se.ended_at,
       EXTRACT(EPOCH FROM (se.ended_at - se.started_at)) as duration_seconds,
       (SELECT COALESCE(MAX(sa.peak_viewers), 0) FROM stream_analytics sa WHERE sa.event_id = se.id) as peak_viewers,
       (SELECT COALESCE(SUM(sed.viewer_count), 0) FROM stream_event_destinations sed WHERE sed.event_id = se.id) as total_viewers
     FROM stream_events se
     WHERE se.user_id = $1 AND se.status = 'ended' ${dateFilter}
     ORDER BY se.started_at DESC
     LIMIT $${params.length}`,
    params
  );

  // Calculate summary stats
  const summary = await queryOne(
    `SELECT
       COUNT(*) as total_streams,
       COALESCE(SUM(EXTRACT(EPOCH FROM (ended_at - started_at))), 0) as total_duration,
       COALESCE(AVG(EXTRACT(EPOCH FROM (ended_at - started_at))), 0) as avg_duration
     FROM stream_events
     WHERE user_id = $1 AND status = 'ended' ${dateFilter}`,
    params.slice(0, -1) // Remove limit param for summary
  );

  res.json({
    events,
    summary: {
      totalStreams: parseInt((summary as any)?.total_streams || '0'),
      totalDuration: Math.round(parseFloat((summary as any)?.total_duration || '0')),
      avgDuration: Math.round(parseFloat((summary as any)?.avg_duration || '0'))
    }
  });
}));

// Get analytics for specific event
router.get('/events/:eventId', asyncHandler(async (req: Request, res: Response) => {
  const { eventId } = req.params;

  // Verify event belongs to user
  const event = await queryOne(
    'SELECT * FROM stream_events WHERE id = $1 AND user_id = $2',
    [eventId, req.user!.id]
  );

  if (!event) {
    throw new AppError('Event not found', 404);
  }

  // Get all analytics snapshots for the event
  const snapshots = await query(
    `SELECT * FROM stream_analytics
     WHERE event_id = $1
     ORDER BY timestamp`,
    [eventId]
  );

  // Get destination performance
  const destinations = await query(
    `SELECT sed.*, sd.name, sd.platform
     FROM stream_event_destinations sed
     JOIN stream_destinations sd ON sed.destination_id = sd.id
     WHERE sed.event_id = $1`,
    [eventId]
  );

  res.json({
    event,
    snapshots,
    destinations: destinations.map((d: any) => ({
      id: d.destination_id,
      name: d.name,
      platform: d.platform,
      status: d.status,
      viewerCount: d.viewer_count || 0,
      startedAt: d.started_at,
      endedAt: d.ended_at,
      error: d.error_message
    }))
  });
}));

// Get platform breakdown
router.get('/platforms', asyncHandler(async (req: Request, res: Response) => {
  const { days = 30 } = req.query;

  const breakdown = await query(
    `SELECT
       sd.platform,
       COUNT(DISTINCT se.id) as stream_count,
       COALESCE(SUM(sed.viewer_count), 0) as total_viewers
     FROM stream_event_destinations sed
     JOIN stream_destinations sd ON sed.destination_id = sd.id
     JOIN stream_events se ON sed.event_id = se.id
     WHERE se.user_id = $1 AND se.started_at >= NOW() - INTERVAL '${days} days'
     GROUP BY sd.platform
     ORDER BY total_viewers DESC`,
    [req.user!.id]
  );

  res.json({ breakdown });
}));

export default router;
