import type { Request, Response, NextFunction } from 'express';
import { registerSchema, loginSchema, googleSchema, logoutSchema } from '../services/auth/auth.dtos';
import * as authService from '../services/auth.service';
import { ApiError } from '../middlewares/error.middleware';
import { ensureRedisConnected } from '../config/redis';

function parseBody<T>(schema: typeof registerSchema | typeof loginSchema | typeof googleSchema | typeof logoutSchema, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError({
      code: 'VALIDATION_ERROR',
      statusCode: 400,
      message: 'Invalid request body',
      details: parsed.error.flatten(),
    });
  }
  return parsed.data as T;
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = parseBody<{
      email: string;
      password: string;
      username: string;
      preferred_lang?: 'id' | 'en';
      bio?: string;
      avatar_url?: string;
    }>(registerSchema, req.body);

    const tokens = await authService.register(input);

    res.status(201).json({
      success: true,
      data: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = parseBody<{
      email: string;
      password: string;
    }>(loginSchema, req.body);

    const tokens = await authService.login(input);

    res.status(200).json({
      success: true,
      data: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function google(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = parseBody<{ idToken: string }>(googleSchema, req.body);

    // Ensure redis connection for refresh token issuance/blacklisting consistency.
    await ensureRedisConnected().catch(() => undefined);

    const tokens = await authService.loginGoogle(input);

    res.status(200).json({
      success: true,
      data: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = parseBody<{ refreshToken: string }>(logoutSchema, req.body);

    await ensureRedisConnected().catch(() => undefined);

    const result = await authService.logout(input.refreshToken);

    res.status(200).json({
      success: result.success,
      data: { success: result.success },
    });
  } catch (err) {
    next(err);
  }
}
