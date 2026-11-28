import { systemClock, type Clock } from '../utils/clock';
import { firstMapEntry } from './cacheKey';

/** Default cap on tracked client buckets to guarantee bounded server memory. */
export const DEFAULT_MAX_RATE_LIMIT_KEYS = 2000;
const DEQUE_COMPACT_MIN_HEAD = 32;

/** Outcome returned by {@link SlidingWindowRateLimiter.consume}. */
export interface RateLimitDecision {
  readonly allowed: boolean;
  readonly limit: number;
  readonly remaining: number;
  readonly retryAfterSeconds: number;
}

/** Configuration options for {@link SlidingWindowRateLimiter}. */
export interface SlidingWindowRateLimiterOptions {
  readonly windowMs: number;
  readonly maxRequests: number;
  readonly maxKeys?: number;
  readonly clock?: Clock;
}

interface TimestampDeque {
  timestamps: number[];
  head: number;
}

/**
 * Bounded-memory sliding-window-log rate limiter backed by per-key head-indexed deques.
 * Replaces O(m) `Array.filter()` reallocations per request with amortized O(1) dequeue.
 */
export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, TimestampDeque>();
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly maxKeys: number;
  private readonly clock: Clock;

  /**
   * Constructs a sliding-window rate limiter with strict memory bounds and injectable clock.
   *
   * @param options - Window length (ms), max requests per window, max tracked keys, and clock.
   */
  constructor(options: SlidingWindowRateLimiterOptions) {
    if (!Number.isFinite(options.windowMs) || options.windowMs <= 0) {
      throw new RangeError('windowMs must be a positive finite number.');
    }
    if (!Number.isInteger(options.maxRequests) || options.maxRequests < 1) {
      throw new RangeError('maxRequests must be a positive integer.');
    }
    this.windowMs = options.windowMs;
    this.maxRequests = options.maxRequests;
    this.maxKeys = Math.max(10, options.maxKeys ?? DEFAULT_MAX_RATE_LIMIT_KEYS);
    this.clock = options.clock ?? systemClock;
  }

  /** Number of active client keys currently tracked in memory. */
  get bucketCount(): number {
    return this.buckets.size;
  }

  /**
   * Records a request attempt for `key` and returns whether it is permitted.
   *
   * @param key - Client identifier (e.g., resolved IP address).
   * @returns Structured {@link RateLimitDecision} with remaining quota and retry-after seconds.
   * @complexity Time: Amortized O(1) per request, Space: O(min(maxKeys, clients) * maxRequests).
   */
  consume(key: string): RateLimitDecision {
    const now = this.clock.nowMs();
    const cutoff = now - this.windowMs;
    const deque = this.buckets.get(key) ?? { timestamps: [], head: 0 };

    // Evict expired timestamps from head in amortized O(1)
    while (
      deque.head < deque.timestamps.length &&
      Number(deque.timestamps[deque.head]) <= cutoff
    ) {
      deque.head += 1;
    }

    if (
      deque.head >= DEQUE_COMPACT_MIN_HEAD &&
      deque.head * 2 >= deque.timestamps.length
    ) {
      deque.timestamps = deque.timestamps.slice(deque.head);
      deque.head = 0;
    }

    const activeCount = deque.timestamps.length - deque.head;
    if (activeCount >= this.maxRequests) {
      const oldestTimestamp = Number(deque.timestamps[deque.head]);
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldestTimestamp + this.windowMs - now) / 1000),
      );
      return {
        allowed: false,
        limit: this.maxRequests,
        remaining: 0,
        retryAfterSeconds,
      };
    }

    deque.timestamps.push(now);
    // Refresh recency order for O(1) LRU eviction when bounded maxKeys is exceeded
    this.buckets.delete(key);
    this.buckets.set(key, deque);

    if (this.buckets.size > this.maxKeys) {
      this.evictOldestKey();
    }

    return {
      allowed: true,
      limit: this.maxRequests,
      remaining: Math.max(0, this.maxRequests - (activeCount + 1)),
      retryAfterSeconds: 0,
    };
  }

  /**
   * Sweeps all completely idle/expired client buckets to reclaim memory periodically.
   *
   * @returns Number of expired buckets removed.
   * @complexity Time: O(k) where k is tracked keys, Space: O(1).
   */
  pruneIdleBuckets(): number {
    const cutoff = this.clock.nowMs() - this.windowMs;
    let removed = 0;
    for (const [key, deque] of this.buckets.entries()) {
      const latest = deque.timestamps[deque.timestamps.length - 1];
      if (latest === undefined || latest <= cutoff) {
        this.buckets.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  private evictOldestKey(): void {
    const [oldestKey] = firstMapEntry(this.buckets);
    this.buckets.delete(oldestKey);
  }
}
