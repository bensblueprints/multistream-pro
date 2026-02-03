import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne } from '../db';
import { generateToken, authenticateToken } from '../middleware/auth';
import { asyncHandler, AppError } from '../middleware/errorHandler';
import { z } from 'zod';

const router = Router();

// Validation schemas
const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1).optional()
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string()
});

// Generate a random stream key
const generateStreamKey = (): string => {
  const prefix = 'ms';
  const random = uuidv4().replace(/-/g, '').substring(0, 24);
  return `${prefix}_${random}`;
};

interface User {
  id: string;
  email: string;
  password_hash: string;
  name: string;
  stream_key: string;
  plan: string;
}

// Register
router.post('/register', asyncHandler(async (req: Request, res: Response) => {
  const { email, password, name } = registerSchema.parse(req.body);

  // Check if user exists
  const existingUser = await queryOne<User>(
    'SELECT id FROM users WHERE email = $1',
    [email]
  );

  if (existingUser) {
    throw new AppError('Email already registered', 400);
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, 12);

  // Generate stream key
  const streamKey = generateStreamKey();

  // Create user
  const result = await query<User>(
    `INSERT INTO users (email, password_hash, name, stream_key)
     VALUES ($1, $2, $3, $4)
     RETURNING id, email, name, stream_key, plan`,
    [email, passwordHash, name || email.split('@')[0], streamKey]
  );

  const user = result[0];

  // Generate token
  const token = generateToken(user.id, user.email);

  res.status(201).json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      streamKey: user.stream_key,
      plan: user.plan
    },
    token
  });
}));

// Login
router.post('/login', asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = loginSchema.parse(req.body);

  // Find user
  const user = await queryOne<User>(
    `SELECT id, email, password_hash, name, stream_key, plan
     FROM users WHERE email = $1`,
    [email]
  );

  if (!user) {
    throw new AppError('Invalid credentials', 401);
  }

  // Verify password
  const isValid = await bcrypt.compare(password, user.password_hash);

  if (!isValid) {
    throw new AppError('Invalid credentials', 401);
  }

  // Generate token
  const token = generateToken(user.id, user.email);

  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      streamKey: user.stream_key,
      plan: user.plan
    },
    token
  });
}));

// Get current user
router.get('/me', authenticateToken, asyncHandler(async (req: Request, res: Response) => {
  res.json({
    user: {
      id: req.user!.id,
      email: req.user!.email,
      name: req.user!.name,
      streamKey: req.user!.stream_key,
      plan: req.user!.plan,
      maxDestinations: req.user!.max_destinations
    }
  });
}));

// Regenerate stream key
router.post('/stream-key/regenerate', authenticateToken, asyncHandler(async (req: Request, res: Response) => {
  const newStreamKey = generateStreamKey();

  await query(
    'UPDATE users SET stream_key = $1, updated_at = NOW() WHERE id = $2',
    [newStreamKey, req.user!.id]
  );

  res.json({ streamKey: newStreamKey });
}));

// Update profile
router.patch('/profile', authenticateToken, asyncHandler(async (req: Request, res: Response) => {
  const { name, email } = req.body;

  // Check if email is being changed and is already taken
  if (email && email !== req.user!.email) {
    const existingUser = await queryOne<User>(
      'SELECT id FROM users WHERE email = $1 AND id != $2',
      [email, req.user!.id]
    );

    if (existingUser) {
      throw new AppError('Email already in use', 400);
    }
  }

  const result = await query<User>(
    `UPDATE users
     SET name = COALESCE($1, name),
         email = COALESCE($2, email),
         updated_at = NOW()
     WHERE id = $3
     RETURNING id, email, name, stream_key, plan`,
    [name, email, req.user!.id]
  );

  const user = result[0];

  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      streamKey: user.stream_key,
      plan: user.plan
    }
  });
}));

// Change password
router.post('/password', authenticateToken, asyncHandler(async (req: Request, res: Response) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    throw new AppError('Current and new password required', 400);
  }

  if (newPassword.length < 8) {
    throw new AppError('New password must be at least 8 characters', 400);
  }

  // Get user with password hash
  const user = await queryOne<User>(
    'SELECT password_hash FROM users WHERE id = $1',
    [req.user!.id]
  );

  if (!user) {
    throw new AppError('User not found', 404);
  }

  // Verify current password
  const isValid = await bcrypt.compare(currentPassword, user.password_hash);

  if (!isValid) {
    throw new AppError('Current password is incorrect', 401);
  }

  // Hash new password
  const newPasswordHash = await bcrypt.hash(newPassword, 12);

  await query(
    'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
    [newPasswordHash, req.user!.id]
  );

  res.json({ message: 'Password changed successfully' });
}));

// Delete account
router.delete('/account', authenticateToken, asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;

  // Delete all user data in order (due to foreign keys)
  await query('DELETE FROM stream_analytics WHERE user_id = $1', [userId]);
  await query('DELETE FROM stream_event_destinations WHERE stream_event_id IN (SELECT id FROM stream_events WHERE user_id = $1)', [userId]);
  await query('DELETE FROM stream_events WHERE user_id = $1', [userId]);
  await query('DELETE FROM stream_destinations WHERE user_id = $1', [userId]);
  await query('DELETE FROM platform_connections WHERE user_id = $1', [userId]);
  await query('DELETE FROM users WHERE id = $1', [userId]);

  res.json({ message: 'Account deleted successfully' });
}));

export default router;
