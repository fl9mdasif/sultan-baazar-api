import { NextFunction, Request, Response } from 'express';
import httpStatus from 'http-status';

type RateLimitEntry = { count: number; resetAt: number };

const WINDOW_MS = 60 * 1000;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

const createRateLimit = (MAX_REQUESTS: number) => {
const requests = new Map<string, RateLimitEntry>();
let lastCleanupAt = 0;

return (req: Request, res: Response, next: NextFunction) => {
  const now = Date.now();
  if (now - lastCleanupAt >= CLEANUP_INTERVAL_MS) {
    for (const [key, entry] of requests) {
      if (entry.resetAt <= now) requests.delete(key);
    }
    lastCleanupAt = now;
  }

  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const current = requests.get(key);
  const entry = !current || current.resetAt <= now
    ? { count: 0, resetAt: now + WINDOW_MS }
    : current;
  entry.count += 1;
  requests.set(key, entry);

  res.setHeader('RateLimit-Limit', MAX_REQUESTS);
  res.setHeader('RateLimit-Remaining', Math.max(0, MAX_REQUESTS - entry.count));
  res.setHeader('RateLimit-Reset', Math.ceil(entry.resetAt / 1000));

  if (entry.count > MAX_REQUESTS) {
    res.setHeader('Retry-After', Math.max(1, Math.ceil((entry.resetAt - now) / 1000)));
    res.status(httpStatus.TOO_MANY_REQUESTS).json({
      success: false,
      statusCode: httpStatus.TOO_MANY_REQUESTS,
      message: 'Too many requests. Please try again later.',
      data: null,
    });
    return;
  }

  next();
};
};

export const apiRateLimit = createRateLimit(120);
// Tighter limit for unauthenticated coupon lookups (blocks code guessing).
export const couponPreviewRateLimit = createRateLimit(10);
