import type { NextFunction, Request, Response } from 'express';
import {
  SlidingWindowRateLimiter,
  type SlidingWindowRateLimiterOptions,
} from '../data-structures';

/** Express middleware extended with observability getter for tracked bucket count. */
export interface RateLimitMiddleware {
  (req: Request, res: Response, next: NextFunction): void;
  getBucketCount(): number;
}

function resolveClientKey(req: Request): string {
  const trustProxy: unknown = req.app?.get('trust proxy');
  if (!trustProxy) {
    return req.socket?.remoteAddress || 'unknown';
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

/**
 * Creates Express per-IP rate-limiting middleware backed by an amortized O(1)
 * {@link SlidingWindowRateLimiter} instance (injectable for deterministic testing).
 *
 * @param optionsOrLimiter - Configuration options or a pre-built rate limiter instance.
 * @returns Configured {@link RateLimitMiddleware}.
 */
export function createRateLimitMiddleware(
  optionsOrLimiter: SlidingWindowRateLimiterOptions | SlidingWindowRateLimiter,
): RateLimitMiddleware {
  const limiter =
    optionsOrLimiter instanceof SlidingWindowRateLimiter
      ? optionsOrLimiter
      : new SlidingWindowRateLimiter(optionsOrLimiter);

  const middleware = (req: Request, res: Response, next: NextFunction): void => {
    const key = resolveClientKey(req);
    const decision = limiter.consume(key);

    res.setHeader('X-RateLimit-Limit', String(decision.limit));
    res.setHeader('X-RateLimit-Remaining', String(decision.remaining));

    if (!decision.allowed) {
      res.setHeader('Retry-After', String(decision.retryAfterSeconds));
      res.status(429).json({
        error: 'Rate limit exceeded. Please wait before retrying.',
        retryAfterSeconds: decision.retryAfterSeconds,
      });
      return;
    }

    next();
  };

  middleware.getBucketCount = () => limiter.bucketCount;
  return middleware;
}
