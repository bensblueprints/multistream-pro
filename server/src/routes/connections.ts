import { Router, Request, Response } from 'express';
import { query, queryOne } from '../db';
import { asyncHandler, AppError } from '../middleware/errorHandler';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// Platform OAuth configurations
const OAUTH_CONFIGS: Record<string, { authUrl: string; tokenUrl: string; scopes: string[] }> = {
  youtube: {
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes: ['https://www.googleapis.com/auth/youtube', 'https://www.googleapis.com/auth/youtube.force-ssl']
  },
  twitch: {
    authUrl: 'https://id.twitch.tv/oauth2/authorize',
    tokenUrl: 'https://id.twitch.tv/oauth2/token',
    scopes: ['channel:manage:broadcast', 'channel:read:stream_key', 'chat:read', 'chat:edit']
  },
  facebook: {
    authUrl: 'https://www.facebook.com/v18.0/dialog/oauth',
    tokenUrl: 'https://graph.facebook.com/v18.0/oauth/access_token',
    scopes: ['publish_video', 'pages_read_engagement', 'pages_manage_posts']
  }
};

interface Connection {
  id: string;
  user_id: string;
  platform: string;
  platform_user_id: string;
  platform_username: string;
  access_token: string;
  refresh_token: string;
  token_expires_at: string;
  is_active: boolean;
  created_at: string;
}

// Get all connections
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const connections = await query<Connection>(
    `SELECT id, platform, platform_user_id, platform_username, is_active, created_at
     FROM platform_connections
     WHERE user_id = $1
     ORDER BY created_at`,
    [req.user!.id]
  );

  res.json({ connections });
}));

// Start OAuth flow
router.get('/:platform/oauth', asyncHandler(async (req: Request, res: Response) => {
  const { platform } = req.params;
  const config = OAUTH_CONFIGS[platform];

  if (!config) {
    throw new AppError(`OAuth not supported for ${platform}`, 400);
  }

  // Get client ID from environment
  const clientId = process.env[`${platform.toUpperCase()}_CLIENT_ID`];
  const redirectUri = process.env[`${platform.toUpperCase()}_REDIRECT_URI`]
    || `${process.env.FRONTEND_URL}/api/connections/${platform}/callback`;

  if (!clientId) {
    throw new AppError(`${platform} OAuth not configured`, 500);
  }

  // Generate state token to prevent CSRF
  const state = Buffer.from(JSON.stringify({
    userId: req.user!.id,
    timestamp: Date.now()
  })).toString('base64');

  // Build OAuth URL
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: config.scopes.join(' '),
    state,
    access_type: 'offline',
    prompt: 'consent'
  });

  const authUrl = `${config.authUrl}?${params.toString()}`;

  res.json({ authUrl });
}));

// OAuth callback
router.get('/:platform/callback', asyncHandler(async (req: Request, res: Response) => {
  const { platform } = req.params;
  const { code, state, error } = req.query;

  if (error) {
    throw new AppError(`OAuth error: ${error}`, 400);
  }

  if (!code || !state) {
    throw new AppError('Missing code or state parameter', 400);
  }

  // Decode state
  let stateData;
  try {
    stateData = JSON.parse(Buffer.from(state as string, 'base64').toString());
  } catch {
    throw new AppError('Invalid state parameter', 400);
  }

  const config = OAUTH_CONFIGS[platform];
  if (!config) {
    throw new AppError(`OAuth not supported for ${platform}`, 400);
  }

  const clientId = process.env[`${platform.toUpperCase()}_CLIENT_ID`];
  const clientSecret = process.env[`${platform.toUpperCase()}_CLIENT_SECRET`];
  const redirectUri = process.env[`${platform.toUpperCase()}_REDIRECT_URI`]
    || `${process.env.FRONTEND_URL}/api/connections/${platform}/callback`;

  // Exchange code for tokens
  const tokenResponse = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId!,
      client_secret: clientSecret!,
      code: code as string,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code'
    })
  });

  if (!tokenResponse.ok) {
    const errorData = await tokenResponse.text();
    console.error('Token exchange error:', errorData);
    throw new AppError('Failed to exchange authorization code', 400);
  }

  const tokens = await tokenResponse.json();

  // Get user info from platform
  const platformUser = await getPlatformUser(platform, tokens.access_token);

  // Save connection
  const connectionId = uuidv4();
  const expiresAt = tokens.expires_in
    ? new Date(Date.now() + tokens.expires_in * 1000)
    : null;

  await query(
    `INSERT INTO platform_connections
     (id, user_id, platform, platform_user_id, platform_username, access_token, refresh_token, token_expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (user_id, platform, platform_user_id)
     DO UPDATE SET access_token = $6, refresh_token = $7, token_expires_at = $8, updated_at = NOW()`,
    [
      connectionId,
      stateData.userId,
      platform,
      platformUser.id,
      platformUser.username,
      tokens.access_token,
      tokens.refresh_token || null,
      expiresAt
    ]
  );

  // Redirect to frontend
  res.redirect(`${process.env.FRONTEND_URL}/dashboard/connections?success=true&platform=${platform}`);
}));

// Delete connection
router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  const result = await query(
    'DELETE FROM platform_connections WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, req.user!.id]
  );

  if (result.length === 0) {
    throw new AppError('Connection not found', 404);
  }

  res.json({ message: 'Connection deleted' });
}));

// Helper function to get user info from platform
async function getPlatformUser(platform: string, accessToken: string): Promise<{ id: string; username: string }> {
  switch (platform) {
    case 'youtube': {
      const response = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      const data = await response.json();
      const channel = data.items?.[0];
      return {
        id: channel?.id || 'unknown',
        username: channel?.snippet?.title || 'Unknown Channel'
      };
    }

    case 'twitch': {
      const response = await fetch('https://api.twitch.tv/helix/users', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Client-Id': process.env.TWITCH_CLIENT_ID || ''
        }
      });
      const data = await response.json();
      const user = data.data?.[0];
      return {
        id: user?.id || 'unknown',
        username: user?.display_name || 'Unknown User'
      };
    }

    case 'facebook': {
      const response = await fetch('https://graph.facebook.com/me?fields=id,name', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      const data = await response.json();
      return {
        id: data.id || 'unknown',
        username: data.name || 'Unknown User'
      };
    }

    default:
      return { id: 'unknown', username: 'Unknown' };
  }
}

export default router;
