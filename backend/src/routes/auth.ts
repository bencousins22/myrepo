import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { validateSchema } from '../middleware/validation';
import { authMiddleware } from '../middleware/auth';
import { logger } from '../utils/logger';
import { RedisClient } from '../utils/redis';

const router = Router();

// Validation schemas
const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  firstName: z.string().min(1).max(50),
  lastName: z.string().min(1).max(50),
  teamName: z.string().min(1).max(100).optional()
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

const RefreshTokenSchema = z.object({
  refreshToken: z.string()
});

// POST /api/auth/register - User registration
router.post('/register', validateSchema(RegisterSchema), async (req: Request, res: Response) => {
  try {
    const { email, password, firstName, lastName, teamName } = req.body;

    // Check if user already exists
    const existingUser = await findUserByEmail(email);
    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: 'User with this email already exists'
      });
    }

    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create user and team if needed
    const user = await createUser({
      email,
      password: hashedPassword,
      firstName,
      lastName,
      teamName,
      role: teamName ? 'admin' : 'member',
      createdAt: new Date().toISOString()
    });

    // Generate tokens
    const { accessToken, refreshToken } = generateTokens(user);

    // Store refresh token in Redis
    await RedisClient.setex(`refresh_token:${user.id}`, 7 * 24 * 3600, refreshToken);

    res.status(201).json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          teamId: user.teamId
        },
        accessToken,
        refreshToken
      }
    });

    logger.info(`User registered: ${user.email}`);
  } catch (error) {
    logger.error('Registration error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to register user'
    });
  }
});

// POST /api/auth/login - User login
router.post('/login', validateSchema(LoginSchema), async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    // Find user
    const user = await findUserByEmail(email);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials'
      });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials'
      });
    }

    // Generate tokens
    const { accessToken, refreshToken } = generateTokens(user);

    // Store refresh token in Redis
    await RedisClient.setex(`refresh_token:${user.id}`, 7 * 24 * 3600, refreshToken);

    // Update last login
    await updateUserLastLogin(user.id);

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          teamId: user.teamId
        },
        accessToken,
        refreshToken
      }
    });

    logger.info(`User logged in: ${user.email}`);
  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to authenticate user'
    });
  }
});

// POST /api/auth/refresh - Refresh access token
router.post('/refresh', validateSchema(RefreshTokenSchema), async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;

    // Verify refresh token
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET || 'fallback-refresh-secret') as any;
    
    // Check if refresh token exists in Redis
    const storedToken = await RedisClient.get(`refresh_token:${decoded.id}`);
    if (!storedToken || storedToken !== refreshToken) {
      return res.status(401).json({
        success: false,
        error: 'Invalid refresh token'
      });
    }

    // Get user details
    const user = await findUserById(decoded.id);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'User not found'
      });
    }

    // Generate new access token
    const newAccessToken = jwt.sign(
      { id: user.id, email: user.email, teamId: user.teamId, role: user.role },
      process.env.JWT_SECRET || 'fallback-secret',
      { expiresIn: '15m' }
    );

    res.json({
      success: true,
      data: {
        accessToken: newAccessToken
      }
    });

    logger.info(`Token refreshed for user: ${user.id}`);
  } catch (error) {
    logger.error('Token refresh error:', error);
    res.status(401).json({
      success: false,
      error: 'Invalid refresh token'
    });
  }
});

// POST /api/auth/logout - User logout
router.post('/logout', authMiddleware, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.id;

    // Remove refresh token from Redis
    await RedisClient.del(`refresh_token:${userId}`);

    res.json({
      success: true,
      message: 'Logged out successfully'
    });

    logger.info(`User logged out: ${userId}`);
  } catch (error) {
    logger.error('Logout error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to logout'
    });
  }
});

// GET /api/auth/me - Get current user profile
router.get('/me', authMiddleware, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.id;
    const user = await findUserById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    res.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        teamId: user.teamId,
        createdAt: user.createdAt,
        lastLoginAt: user.lastLoginAt
      }
    });
  } catch (error) {
    logger.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get user profile'
    });
  }
});

// Helper functions
function generateTokens(user: any) {
  const accessToken = jwt.sign(
    { id: user.id, email: user.email, teamId: user.teamId, role: user.role },
    process.env.JWT_SECRET || 'fallback-secret',
    { expiresIn: '15m' }
  );

  const refreshToken = jwt.sign(
    { id: user.id },
    process.env.JWT_REFRESH_SECRET || 'fallback-refresh-secret',
    { expiresIn: '7d' }
  );

  return { accessToken, refreshToken };
}

// Mock database functions - replace with actual database implementation
async function findUserByEmail(email: string): Promise<any> {
  // Mock implementation
  return null;
}

async function findUserById(id: string): Promise<any> {
  // Mock implementation
  return {
    id,
    email: 'user@example.com',
    firstName: 'John',
    lastName: 'Doe',
    role: 'admin',
    teamId: 'team1',
    createdAt: '2024-01-01T00:00:00Z',
    lastLoginAt: '2024-01-01T00:00:00Z'
  };
}

async function createUser(userData: any): Promise<any> {
  // Mock implementation
  return {
    id: `user_${Date.now()}`,
    teamId: `team_${Date.now()}`,
    ...userData
  };
}

async function updateUserLastLogin(userId: string): Promise<void> {
  // Mock implementation
  logger.info(`Updated last login for user: ${userId}`);
}

export { router as authRouter };