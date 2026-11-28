import { describe, test } from 'vitest';
import { LruTtlCache, SlidingWindowRateLimiter } from '../../src/data-structures';
import { FakeClock } from '../fakes';

function runLruWorkload(n: number): void {
  const clock = new FakeClock();
  const cache = new LruTtlCache<string, number>({
    maxEntries: 512,
    defaultTtlMs: 60_000,
    clock,
  });
  for (let i = 0; i < n; i++) {
    cache.set(`k-${i % 1024}`, i);
    cache.get(`k-${(i * 7) % 1024}`);
  }
}

function runNaiveScanCacheWorkload(n: number): void {
  const store = new Map<
    string,
    { value: number; expiresAtMs: number; lastUsed: number }
  >();
  let tick = 0;
  for (let i = 0; i < n; i++) {
    tick += 1;
    const key = `k-${i % 1024}`;
    if (!store.has(key) && store.size >= 512) {
      let oldestKey: string | null = null;
      let oldestTick = Infinity;
      for (const [k, entry] of store.entries()) {
        if (entry.lastUsed < oldestTick) {
          oldestTick = entry.lastUsed;
          oldestKey = k;
        }
      }
      if (oldestKey !== null) store.delete(oldestKey);
    }
    store.set(key, { value: i, expiresAtMs: 60_000, lastUsed: tick });
    const hit = store.get(`k-${(i * 7) % 1024}`);
    if (hit !== undefined) hit.lastUsed = tick;
  }
}

function runRateLimiterWorkload(n: number): void {
  const clock = new FakeClock();
  const limiter = new SlidingWindowRateLimiter({
    windowMs: 60_000,
    maxRequests: 120,
    maxKeys: 2000,
    clock,
  });
  for (let i = 0; i < n; i++) {
    if (i % 50 === 0) clock.advanceMs(1000);
    limiter.consume(`ip-${i % 64}`);
  }
}

function runNaiveFilterRateLimiterWorkload(n: number): void {
  const buckets = new Map<string, number[]>();
  let now = 0;
  for (let i = 0; i < n; i++) {
    if (i % 50 === 0) now += 1000;
    const key = `ip-${i % 64}`;
    const cutoff = now - 60_000;
    const active = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);
    if (active.length < 120) active.push(now);
    buckets.set(key, active);
  }
}

describe('Backend Data Structures Micro-Benchmarks (Vitest 5)', () => {
  test('LruTtlCache O(1) vs Naive O(n) Scan Eviction [n=1k, 10k, 100k]', async ({
    bench,
  }) => {
    await bench.compare(
      bench('LruTtlCache O(1) [n=1,000]', () => runLruWorkload(1_000)),
      bench('Naive O(n) scan cache [n=1,000]', () => runNaiveScanCacheWorkload(1_000)),
    );
    await bench.compare(
      bench('LruTtlCache O(1) [n=10,000]', () => runLruWorkload(10_000)),
      bench('Naive O(n) scan cache [n=10,000]', () => runNaiveScanCacheWorkload(10_000)),
    );
    await bench.compare(
      bench('LruTtlCache O(1) [n=100,000]', () => runLruWorkload(100_000)),
      bench('Naive O(n) scan cache [n=100,000]', () =>
        runNaiveScanCacheWorkload(100_000),
      ),
      { iterations: 12, warmupIterations: 2, time: 200 },
    );
  }, 120_000);

  test('SlidingWindowRateLimiter Amortized O(1) vs Naive Array.filter O(m) [n=1k, 10k, 100k]', async ({
    bench,
  }) => {
    await bench.compare(
      bench('Head-indexed deque O(1) [n=1,000]', () => runRateLimiterWorkload(1_000)),
      bench('Naive Array.filter O(m) [n=1,000]', () =>
        runNaiveFilterRateLimiterWorkload(1_000),
      ),
    );
    await bench.compare(
      bench('Head-indexed deque O(1) [n=10,000]', () => runRateLimiterWorkload(10_000)),
      bench('Naive Array.filter O(m) [n=10,000]', () =>
        runNaiveFilterRateLimiterWorkload(10_000),
      ),
    );
    await bench.compare(
      bench('Head-indexed deque O(1) [n=100,000]', () => runRateLimiterWorkload(100_000)),
      bench('Naive Array.filter O(m) [n=100,000]', () =>
        runNaiveFilterRateLimiterWorkload(100_000),
      ),
    );
  });
});
