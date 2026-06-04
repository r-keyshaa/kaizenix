import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import type { Request, Response, NextFunction } from 'express';

import { healthHandler } from './routes/health';
import authRouter from './routes/auth.routes';
import checkinRouter from './routes/checkin.routes';
import aiRouter from './routes/ai.routes';
import { errorMiddleware } from './middlewares/error.middleware';


const app = express();


const allowedCorsOrigins: string[] = [];

app.disable('x-powered-by');

app.set('trust proxy', true);

app.use(
  helmet({
    contentSecurityPolicy: false,
  }),
);

app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests with no origin (e.g., mobile apps, curl).
      if (!origin) return callback(null, true);
      if (allowedCorsOrigins.length === 0) return callback(null, true);
      if (allowedCorsOrigins.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  }),
);

app.use(cookieParser());

app.use(
  express.json({
    limit: '1mb',
    strict: true,
  }),
);

app.use(
  express.urlencoded({
    extended: false,
    limit: '1mb',
  }),
);

function getRequestId(req: Request): string | undefined {

  const raw = req.headers['x-request-id'];
  return typeof raw === 'string' && raw.trim().length > 0 ? raw : undefined;
}

app.use((req: Request, _res: Response, next: NextFunction) => {
  const requestId = getRequestId(req);
  if (requestId) {
    req.headers['x-request-id'] = requestId;
  }
  next();
});

function ipKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    const first = forwarded.split(',')[0]?.trim();
    if (first && first.length > 0) return first;
  }
  return typeof req.ip === 'string' && req.ip.length > 0 ? req.ip : 'unknown';
}

const generalRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => ipKey(req),
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please try again later.',
    },
  },
});

const sensitiveRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => ipKey(req),
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests on this endpoint. Please try again later.',
    },
  },
});

/**
 * Apply general rate limiting to all API calls.
 * Note: sensitive routes can be wrapped using `sensitiveRouteMiddleware`.
 */
app.use('/api/v1', generalRateLimiter);

/**
 * API base prefix.
 * Auth + features are mounted under /api/v1
 */
app.use('/api/v1/auth', authRouter);

// Check-in & streaks
app.use('/api/v1/checkin', checkinRouter);

// AI Coach (SSE streaming)
app.use('/api/v1/ai', aiRouter);

// Health (no JWT required)
app.get('/health', healthHandler);


// Health for missing routes under API prefix.
app.use('/api/v1', (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Endpoint not found',
    },
    requestId: getRequestId(req),
  });
});

export const sensitiveRouteMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  sensitiveRateLimiter(req, res, next);
};

// Global error handler must be last.
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (err) return errorMiddleware(err, req, res, next);
});

// Fallback 404 handler for non-API paths.
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
    },
    requestId: getRequestId(req),
  });
});

export { app };
