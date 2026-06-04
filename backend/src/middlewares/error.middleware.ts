import type { Request, Response, NextFunction } from 'express';

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'CONFLICT'
  | 'INTERNAL_ERROR'
  | 'SERVICE_UNAVAILABLE';

export class ApiError extends Error {
  public readonly code: ApiErrorCode;
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(params: { code: ApiErrorCode; statusCode: number; message: string; details?: unknown }) {
    super(params.message);
    this.code = params.code;
    this.statusCode = params.statusCode;
    this.details = params.details;
    this.name = 'ApiError';
  }
}

export function notImplementedError(): never {
  throw new ApiError({
    code: 'INTERNAL_ERROR',
    statusCode: 500,
    message: 'Not Implemented',
  });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorMiddleware(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (res.headersSent) {
    return;
  }

  const requestId = (req.headers['x-request-id'] as string | undefined) ?? undefined;

  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details ?? undefined,
        requestId,
      },
    });
    return;
  }

  // Handle common express errors
  const message = err instanceof Error ? err.message : 'Internal Server Error';

  // Keep response safe (do not leak stack traces in production).
  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message,
      details: undefined,
      requestId,
    },
  });
}
