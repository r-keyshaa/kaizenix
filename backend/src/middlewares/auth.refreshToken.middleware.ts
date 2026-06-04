import type { Request, Response, NextFunction } from 'express';
import { verifyRefreshToken, type RefreshTokenClaims } from '../config/jwt';
import { ApiError } from './error.middleware';

export type RefreshAuthenticatedRequest = Request & {
  refreshAuth?: {
    userUuid: string;
    claims: RefreshTokenClaims;
  };
};

function readRefreshToken(req: Request): string | null {
  const headerToken = req.header('x-refresh-token') ?? req.header('x-refresh');
  if (headerToken && headerToken.trim().length > 0) return headerToken.trim();

  if (req.body && typeof req.body === 'object') {
    const bodyToken = (req.body as any).refreshToken;
    if (typeof bodyToken === 'string' && bodyToken.trim().length > 0) return bodyToken.trim();
  }

  return null;
}

export function requireRefreshToken(req: Request, _res: Response, next: NextFunction): void {
  const token = readRefreshToken(req);
  if (!token) {
    next(
      new ApiError({
        code: 'UNAUTHORIZED',
        statusCode: 401,
        message: 'Missing refresh token',
      }),
    );
    return;
  }

  try {
    const claims = verifyRefreshToken(token);
    if (claims.token_type !== 'refresh') {
      next(
        new ApiError({
          code: 'UNAUTHORIZED',
          statusCode: 401,
          message: 'Invalid refresh token',
        }),
      );
      return;
    }

    const userUuid = claims.sub;
    if (!userUuid) {
      next(
        new ApiError({
          code: 'UNAUTHORIZED',
          statusCode: 401,
          message: 'Invalid refresh token payload',
        }),
      );
      return;
    }

    (req as RefreshAuthenticatedRequest).refreshAuth = {
      userUuid,
      claims,
    };

    next();
  } catch {
    next(
      new ApiError({
        code: 'UNAUTHORIZED',
        statusCode: 401,
        message: 'Invalid or expired refresh token',
      }),
    );
  }
}
