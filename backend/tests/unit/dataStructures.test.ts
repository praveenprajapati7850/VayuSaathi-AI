import { describe, expect, it } from 'vitest';
import {
  buildSha256CacheKey,
  canonicalizeForHash,
  InFlightCoalescer,
  LruTtlCache,
  SlidingWindowRateLimiter,
} from '../../src/data-structures';
import { firstMapEntry } from '../../src/data-structures/cacheKey';
import { FakeClock } from '../fakes';

describe('LruTtlCache (O(1) True-LRU + TTL)', () => {
  it('validates constructor and per-entry TTL bounds', () => {
    expect(() => new LruTtlCache({ maxEntries: 0, defaultTtlMs: 1000 })).toThrow(
      RangeError,
    );
    expect(() => new LruTtlCache({ maxEntries: 1.5, defaultTtlMs: 1000 })).toThrow(
      RangeError,
    );
    expect(() => new LruTtlCache({ defaultTtlMs: 0 })).toThrow(RangeError);
    expect(() => new LruTtlCache({ defaultTtlMs: Number.NaN })).toThrow(RangeError);

    const cache = new LruTtlCache<string, number>({ defaultTtlMs: 1000 });
    expect(() => cache.set('a', 1, 0)).toThrow(RangeError);
    expect(cache.getStats().hitRatePct).toBe(0);
  });

  it('refreshes LRU recency on get/update, evicts least-recently-used in O(1), and expires lazily', () => {
    const clock = new FakeClock();
    const cache = new LruTtlCache<string, number>({
      maxEntries: 2,
      defaultTtlMs: 1_000,
      clock,
    });

    expect(cache.get('missing')).toBeUndefined();
    cache.set('a', 1);
    cache.set('b', 2);
    // Access 'a' so 'b' becomes LRU
    expect(cache.get('a')).toBe(1);
    // Updating existing key 'a' refreshes it without evicting
    cache.set('a', 10, 5_000);
    // Inserting 'c' evicts 'b' (unexpired -> evictions++)
    cache.set('c', 3, 500);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('c')).toBe(3);
    expect(cache.get('a')).toBe(10);

    // Advance 600ms: 'c' (ttl 500ms, LRU) is expired while 'a' (ttl 5000ms, MRU) is valid
    clock.advanceMs(600);
    // Inserting 'd' while at capacity evicts expired 'c' -> counts as expiration
    cache.set('d', 4, 200);
    expect(cache.get('d')).toBe(4);

    // Advance 300ms so 'd' expires lazily on get
    clock.advanceMs(300);
    expect(cache.get('d')).toBeUndefined();

    // Insert short-lived 'e' and verify pruneExpired via getStats
    cache.set('e', 5, 100);
    clock.advanceMs(200);
    const stats = cache.getStats();
    expect(stats.size).toBe(1);
    expect(stats.hits).toBeGreaterThan(0);
    expect(stats.misses).toBeGreaterThan(0);
    expect(stats.evictions).toBe(1);
    expect(stats.expirations).toBeGreaterThanOrEqual(3);
    expect(stats.hitRatePct).toBeGreaterThan(0);

    expect(cache.delete('a')).toBe(true);
    expect(cache.delete('a')).toBe(false);
    cache.set('x', 99);
    cache.clear();
    expect(cache.getStats().size).toBe(0);
  });
});

describe('InFlightCoalescer (O(1) Concurrent Request Deduplication)', () => {
  it('deduplicates concurrent callers and always cleans up after resolve or reject', async () => {
    const coalescer = new InFlightCoalescer<string, string>();
    let runs = 0;

    let release!: () => void;
    const gate = new Promise<void>((r) => {
      release = r;
    });

    const p1 = coalescer.run('delhi', async () => {
      runs += 1;
      await gate;
      return 'snapshot-1';
    });
    const p2 = coalescer.run('delhi', async () => {
      runs += 1;
      return 'should-not-run';
    });

    expect(coalescer.activeCount).toBe(1);
    release();
    expect(await Promise.all([p1, p2])).toEqual(['snapshot-1', 'snapshot-1']);
    expect(runs).toBe(1);
    expect(coalescer.activeCount).toBe(0);

    // Rejection cleans up cleanly
    await expect(
      coalescer.run('fail-key', async () => {
        throw new Error('upstream down');
      }),
    ).rejects.toThrow('upstream down');
    expect(coalescer.activeCount).toBe(0);
  });
});

describe('SlidingWindowRateLimiter (Amortized O(1) Deque + Bounded Keys)', () => {
  it('validates options, enforces sliding quota, compacts deque, caps maxKeys, and prunes idle buckets', () => {
    expect(() => new SlidingWindowRateLimiter({ windowMs: 0, maxRequests: 5 })).toThrow(
      RangeError,
    );
    expect(
      () => new SlidingWindowRateLimiter({ windowMs: 1000, maxRequests: 0 }),
    ).toThrow(RangeError);

    const clock = new FakeClock();
    const limiter = new SlidingWindowRateLimiter({
      windowMs: 1_000,
      maxRequests: 2,
      maxKeys: 10,
      clock,
    });

    const d1 = limiter.consume('ip-1');
    expect(d1.allowed).toBe(true);
    expect(d1.remaining).toBe(1);

    clock.advanceMs(200);
    const d2 = limiter.consume('ip-1');
    expect(d2.allowed).toBe(true);
    expect(d2.remaining).toBe(0);

    const blocked = limiter.consume('ip-1');
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(1);

    // Advance past first timestamp so sliding window opens up
    clock.advanceMs(900);
    expect(limiter.consume('ip-1').allowed).toBe(true);

    // Exercise deque compaction threshold (DEQUE_COMPACT_MIN_HEAD = 32)
    const highQuota = new SlidingWindowRateLimiter({
      windowMs: 100,
      maxRequests: 100,
      clock,
    });
    for (let i = 0; i < 40; i++) {
      highQuota.consume('burst-ip');
    }
    clock.advanceMs(200);
    expect(highQuota.consume('burst-ip').allowed).toBe(true);

    // Exercise maxKeys LRU cap eviction (> 10 distinct keys)
    for (let k = 0; k < 15; k++) {
      limiter.consume(`client-${k}`);
    }
    expect(limiter.bucketCount).toBe(10);

    // Idle bucket pruning (keeping one fresh bucket and expiring the rest)
    clock.advanceMs(2_000);
    limiter.consume('fresh-client');
    const pruned = limiter.pruneIdleBuckets();
    expect(pruned).toBe(9);
    expect(limiter.bucketCount).toBe(1);
    const defaultClockLimiter = new SlidingWindowRateLimiter({
      windowMs: 1_000,
      maxRequests: 2,
    });
    expect(defaultClockLimiter.consume('default-clock-ip').allowed).toBe(true);
  });
});

describe('Canonical SHA-256 Cache Keys & Map Helpers', () => {
  it('produces identical digests regardless of nested key order and guards empty Map access', () => {
    const k1 = buildSha256CacheKey('ns', {
      b: 2,
      a: [1, null, undefined, { y: true, x: 'hi' }],
    });
    const k2 = buildSha256CacheKey('ns', {
      a: [1, null, undefined, { x: 'hi', y: true }],
      b: 2,
    });
    expect(k1).toBe(k2);
    expect(k1.startsWith('ns:')).toBe(true);
    expect(canonicalizeForHash({ b: 1, a: 2 })).toBe('{"a":2,"b":1}');
    expect(() => firstMapEntry(new Map())).toThrow(RangeError);
    expect(firstMapEntry(new Map([['k', 42]]))).toEqual(['k', 42]);
  });
});
