import type { NextFunction, Request, Response } from 'express';

interface RateBucket {
  timestamps: number[];
  lastSeenMs: number;
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  maxBuckets?: number;
  nowFn?: () => number;
}

export const DEFAULT_MAX_RATE_LIMIT_BUCKETS = 2000;

/**
 * Resolves the client IP using Express's trust-proxy-aware req.ip.
 * When trust proxy is disabled, req.ip falls back to socket.remoteAddress so
 * spoofed X-Forwarded-For headers cannot bypass rate limiting.
 */
function resolveClientKey(req: Request): string {
  const trustProxy = req.app?.get('trust proxy');
  if (!trustProxy) {
    return req.socket?.remoteAddress || 'unknown';
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

/**
 * Bounded-memory sliding-window per-IP rate limiter for general API and AI routes.
 */
export function createRateLimiter(options: RateLimiterOptions) {
  const buckets = new Map<string, RateBucket>();
  const nowFn = options.nowFn ?? (() => Date.now());
  const maxBuckets = Math.max(10, options.maxBuckets ?? DEFAULT_MAX_RATE_LIMIT_BUCKETS);

  const middleware = (req: Request, res: Response, next: NextFunction): void => {
    const key = resolveClientKey(req);
    const now = nowFn();
    const cutoff = now - options.windowMs;

    const existing = buckets.get(key) ?? { timestamps: [], lastSeenMs: now };
    existing.timestamps = existing.timestamps.filter((t) => t > cutoff);
    existing.lastSeenMs = now;

    if (existing.timestamps.length >= options.maxRequests) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((existing.timestamps[0] + options.windowMs - now) / 1000),
      );
      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Rate limit exceeded. Please wait before retrying.',
        retryAfterSeconds: retryAfterSec,
      });
      return;
    }

    existing.timestamps.push(now);
    // Refresh recency order in Map for bounded LRU eviction
    buckets.delete(key);
    buckets.set(key, existing);

    // Strictly bound memory: first prune expired buckets, then evict oldest if still above cap
    if (buckets.size > maxBuckets) {
      for (const [k, b] of buckets.entries()) {
        if (b.timestamps.every((t) => t <= cutoff)) {
          buckets.delete(k);
        }
      }
      while (buckets.size > maxBuckets) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey === undefined) break;
        buckets.delete(oldestKey);
      }
    }

    const remaining = Math.max(0, options.maxRequests - existing.timestamps.length);
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    next();
  };

  middleware.getBucketCount = () => buckets.size;
  return middleware;
}
