import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, type AccessTokenClaims } from '../config/jwt';
import { ApiError } from './error.middleware';

export type AuthenticatedRequest = Request & {
  auth?: {
    userUuid: string;
    claims: AccessTokenClaims;
  };
};

export function requireAccessToken(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.header('authorization');
  if (!authHeader) {
    next(
      new ApiError({
        code: 'UNAUTHORIZED',
        statusCode: 401,
        message: 'Missing Authorization header',
      }),
    );
    return;
  }

  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2) {
    next(
      new ApiError({
        code: 'UNAUTHORIZED',
        statusCode: 401,
        message: 'Invalid Authorization header format',
      }),
    );
    return;
  }

  const scheme = parts[0];
  const token = parts[1];

  if (!scheme || scheme.toLowerCase() !== 'bearer') {
    next(
      new ApiError({
        code: 'UNAUTHORIZED',
        statusCode: 401,
        message: 'Invalid Authorization scheme',
      }),
    );
    return;
  }

  if (!token || token.trim().length === 0) {
    next(
      new ApiError({
        code: 'UNAUTHORIZED',
        statusCode: 401,
        message: 'Missing Bearer token',
      }),
    );
    return;
  }

  try {
    const claims = verifyAccessToken(token);
    const userUuid = claims.sub;

    if (!userUuid) {
      next(
        new ApiError({
          code: 'UNAUTHORIZED',
          statusCode: 401,
          message: 'Invalid access token',
        }),
      );
      return;
    }

    (req as AuthenticatedRequest).auth = {
      userUuid,
      claims,
    };

    next();
  } catch {
    next(
      new ApiError({
        code: 'UNAUTHORIZED',
        statusCode: 401,
        message: 'Invalid or expired access token',
      }),
    );
  }
}
