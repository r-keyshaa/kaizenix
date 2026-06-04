import rateLimit from 'express-rate-limit';
import type { Request } from 'express';

function ipKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    const first = forwarded.split(',')[0]?.trim();
    if (first && first.length > 0) return first;
  }
  return typeof req.ip === 'string' && req.ip.length > 0 ? req.ip : 'unknown';
}

export const sensitive20RateLimiter = rateLimit({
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

