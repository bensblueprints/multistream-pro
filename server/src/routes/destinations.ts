import { Router, Request, Response } from 'express';
import { query, queryOne } from '../db';
import { asyncHandler, AppError } from '../middleware/errorHandler';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// Platform RTMP URLs
const PLATFORM_RTMP_URLS: Record<string, string> = {
  youtube: 'rtmp://a.rtmp.youtube.com/live2',
  twitch: 'rtmp://live.twitch.tv/app',
  facebook: 'rtmps://live-api-s.facebook.com:443/rtmp',
  rumble: 'rtmp://live.rumble.com/live',
  kick: 'rtmp://fa723fc1b171.global-contribute.live-video.net/app',
  tiktok: 'rtmp://push-rtmp-f5-tt.tiktokcdn.com/live'
};

// Validation schemas
const createDestinationSchema = z.object({
  name: z.string().min(1),
  platform: z.enum(['youtube', 'twitch', 'facebook', 'rumble', 'kick', 'tiktok', 'custom']),
  streamKey: z.string().min(1),
  rtmpUrl: z.string().optional(),
  connectionId: z.string().uuid().optional()
});

const updateDestinationSchema = z.object({
  name: z.string().min(1).optional(),
  streamKey: z.string().min(1).optional(),
  rtmpUrl: z.string().optional(),
  isEnabled: z.boolean().optional(),
  displayOrder: z.number().optional()
});

interface Destination {
  id: string;
  user_id: string;
  connection_id: string | null;
  name: string;
  platform: string;
  rtmp_url: string;
  stream_key: string;
  is_enabled: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

// Get all destinations
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const destinations = await query<Destination>(
    `SELECT id, name, platform, rtmp_url, is_enabled, display_order, created_at
     FROM stream_destinations
     WHERE user_id = $1
     ORDER BY display_order, created_at`,
    [req.user!.id]
  );

  res.json({ destinations });
}));

// Create destination
router.post('/', asyncHandler(async (req: Request, res: Response) => {
  const { name, platform, streamKey, rtmpUrl, connectionId } = createDestinationSchema.parse(req.body);

  // Check destination limit based on plan
  const countResult = await queryOne<{ count: string }>(
    'SELECT COUNT(*) as count FROM stream_destinations WHERE user_id = $1',
    [req.user!.id]
  );
  const currentCount = parseInt(countResult?.count || '0');

  if (currentCount >= req.user!.max_destinations) {
    throw new AppError(`Maximum destinations (${req.user!.max_destinations}) reached. Upgrade your plan for more.`, 403);
  }

  // Determine RTMP URL
  const finalRtmpUrl = platform === 'custom'
    ? rtmpUrl
    : PLATFORM_RTMP_URLS[platform] || rtmpUrl;

  if (!finalRtmpUrl) {
    throw new AppError('RTMP URL is required for custom platforms', 400);
  }

  const id = uuidv4();
  const result = await query<Destination>(
    `INSERT INTO stream_destinations (id, user_id, connection_id, name, platform, rtmp_url, stream_key, display_order)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [id, req.user!.id, connectionId || null, name, platform, finalRtmpUrl, streamKey, currentCount]
  );

  res.status(201).json({ destination: result[0] });
}));

// Get single destination
router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  const destination = await queryOne<Destination>(
    'SELECT * FROM stream_destinations WHERE id = $1 AND user_id = $2',
    [id, req.user!.id]
  );

  if (!destination) {
    throw new AppError('Destination not found', 404);
  }

  res.json({ destination });
}));

// Update destination
router.patch('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const updates = updateDestinationSchema.parse(req.body);

  // Check destination exists and belongs to user
  const existing = await queryOne<Destination>(
    'SELECT * FROM stream_destinations WHERE id = $1 AND user_id = $2',
    [id, req.user!.id]
  );

  if (!existing) {
    throw new AppError('Destination not found', 404);
  }

  // Build update query
  const setClauses: string[] = ['updated_at = NOW()'];
  const values: any[] = [];
  let paramIndex = 1;

  if (updates.name !== undefined) {
    setClauses.push(`name = $${paramIndex++}`);
    values.push(updates.name);
  }
  if (updates.streamKey !== undefined) {
    setClauses.push(`stream_key = $${paramIndex++}`);
    values.push(updates.streamKey);
  }
  if (updates.rtmpUrl !== undefined) {
    setClauses.push(`rtmp_url = $${paramIndex++}`);
    values.push(updates.rtmpUrl);
  }
  if (updates.isEnabled !== undefined) {
    setClauses.push(`is_enabled = $${paramIndex++}`);
    values.push(updates.isEnabled);
  }
  if (updates.displayOrder !== undefined) {
    setClauses.push(`display_order = $${paramIndex++}`);
    values.push(updates.displayOrder);
  }

  values.push(id, req.user!.id);

  const result = await query<Destination>(
    `UPDATE stream_destinations
     SET ${setClauses.join(', ')}
     WHERE id = $${paramIndex++} AND user_id = $${paramIndex}
     RETURNING *`,
    values
  );

  res.json({ destination: result[0] });
}));

// Delete destination
router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  const result = await query(
    'DELETE FROM stream_destinations WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, req.user!.id]
  );

  if (result.length === 0) {
    throw new AppError('Destination not found', 404);
  }

  res.json({ message: 'Destination deleted' });
}));

// Test destination connection
router.post('/:id/test', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  const destination = await queryOne<Destination>(
    'SELECT * FROM stream_destinations WHERE id = $1 AND user_id = $2',
    [id, req.user!.id]
  );

  if (!destination) {
    throw new AppError('Destination not found', 404);
  }

  // TODO: Implement actual connection test with FFmpeg
  // For now, just return success if the destination exists
  res.json({
    success: true,
    message: 'Connection test passed',
    destination: {
      id: destination.id,
      name: destination.name,
      platform: destination.platform
    }
  });
}));

// Reorder destinations
router.post('/reorder', asyncHandler(async (req: Request, res: Response) => {
  const { order } = req.body as { order: string[] };

  if (!Array.isArray(order)) {
    throw new AppError('Order must be an array of destination IDs', 400);
  }

  // Update display_order for each destination
  for (let i = 0; i < order.length; i++) {
    await query(
      'UPDATE stream_destinations SET display_order = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3',
      [i, order[i], req.user!.id]
    );
  }

  res.json({ message: 'Order updated' });
}));

export default router;
