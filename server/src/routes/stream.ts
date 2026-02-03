import { Router, Request, Response } from 'express';
import { query, queryOne } from '../db';
import { asyncHandler, AppError } from '../middleware/errorHandler';
import { streamManager } from '../index';

const router = Router();

// Get stream key and RTMP URL
router.get('/key', asyncHandler(async (req: Request, res: Response) => {
  const rtmpUrl = `rtmp://${process.env.RTMP_HOST || 'localhost'}:${process.env.RTMP_PORT || 1935}/live`;

  res.json({
    rtmpUrl,
    streamKey: req.user!.stream_key
  });
}));

// Get current stream status
router.get('/status', asyncHandler(async (req: Request, res: Response) => {
  const status = streamManager.getStreamStatus(req.user!.id);
  res.json(status);
}));

// Manually start streaming (used when destinations change while live)
router.post('/start', asyncHandler(async (req: Request, res: Response) => {
  // This is typically triggered automatically by RTMP server
  // but can be used to restart destinations
  res.json({ message: 'Stream control is automatic via RTMP' });
}));

// Stop streaming to all destinations
router.post('/stop', asyncHandler(async (req: Request, res: Response) => {
  await streamManager.stopStream(req.user!.id);
  res.json({ message: 'Stream stopped' });
}));

// Stop specific destination
router.post('/destinations/:destinationId/stop', asyncHandler(async (req: Request, res: Response) => {
  const { destinationId } = req.params;
  await streamManager.stopDestination(req.user!.id, destinationId);
  res.json({ message: 'Destination stopped' });
}));

// Get stream health metrics
router.get('/health', asyncHandler(async (req: Request, res: Response) => {
  const status = streamManager.getStreamStatus(req.user!.id);

  if (!status.isLive) {
    return res.json({ isLive: false });
  }

  // Get latest analytics
  const analytics = await queryOne(
    `SELECT * FROM stream_analytics
     WHERE event_id = $1
     ORDER BY timestamp DESC
     LIMIT 1`,
    [status.eventId]
  );

  res.json({
    isLive: true,
    eventId: status.eventId,
    startedAt: status.startedAt,
    destinations: status.destinations,
    metrics: analytics || {
      bitrate: 0,
      fps: 0,
      resolution: 'unknown'
    }
  });
}));

// Get stream history
router.get('/history', asyncHandler(async (req: Request, res: Response) => {
  const { limit = 10, offset = 0 } = req.query;

  const events = await query(
    `SELECT id, title, status, started_at, ended_at, created_at
     FROM stream_events
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT $2 OFFSET $3`,
    [req.user!.id, limit, offset]
  );

  const countResult = await queryOne<{ count: string }>(
    'SELECT COUNT(*) as count FROM stream_events WHERE user_id = $1',
    [req.user!.id]
  );

  res.json({
    events,
    total: parseInt(countResult?.count || '0'),
    limit: Number(limit),
    offset: Number(offset)
  });
}));

// Get specific stream event
router.get('/events/:eventId', asyncHandler(async (req: Request, res: Response) => {
  const { eventId } = req.params;

  const event = await queryOne(
    `SELECT * FROM stream_events WHERE id = $1 AND user_id = $2`,
    [eventId, req.user!.id]
  );

  if (!event) {
    throw new AppError('Event not found', 404);
  }

  // Get destination statuses for this event
  const destinations = await query(
    `SELECT sed.*, sd.name, sd.platform
     FROM stream_event_destinations sed
     JOIN stream_destinations sd ON sed.destination_id = sd.id
     WHERE sed.event_id = $1`,
    [eventId]
  );

  res.json({ event, destinations });
}));

export default router;
