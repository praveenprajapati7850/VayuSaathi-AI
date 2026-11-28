import { createHash } from 'node:crypto';

export const DEFAULT_MAX_CACHE_ENTRIES = 100;

export interface CacheStats {
  size: number;
  maxEntries: number;
  hits: number;
  misses: number;
  evictions: number;
  expirations: number;
  hitRatePct: number;
}

interface CacheEntry<T> {
  value: T;
  expiresAtMs: number;
  insertedAtMs: number;
}

/**
 * Deterministic deep-sorted canonical JSON serialization so equivalent payloads
 * regardless of object key order produce identical SHA-256 cache keys.
 */
export function canonicalizeForHash(value: unknown): string {
  if (value === null || value === undefined) {
    return String(value);
  }
  if (typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeForHash(item)).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const sortedKeys = Object.keys(record).sort();
  const pairs = sortedKeys.map(
    (key) => `${JSON.stringify(key)}:${canonicalizeForHash(record[key])}`,
  );
  return `{${pairs.join(',')}}`;
}

/**
 * Privacy-conscious, deterministic SHA-256 cache key generator.
 * Raw coordinates, profile attributes, and free-text notes are hashed rather than stored in key strings.
 */
export function buildSha256CacheKey(namespace: string, payload: unknown): string {
  const canonical = `${namespace}:${canonicalizeForHash(payload)}`;
  const digest = createHash('sha256').update(canonical).digest('hex');
  return `${namespace}:${digest}`;
}

/**
 * Bounded true-LRU + TTL in-memory cache with optional SHA-256 key hashing.
 * Default capacity is bounded at 100 entries.
 */
export class LruTtlCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;
  private readonly nowFn: () => number;

  private hits = 0;
  private misses = 0;
  private evictions = 0;
  private expirations = 0;

  constructor(options: {
    maxEntries?: number;
    defaultTtlMs: number;
    nowFn?: () => number;
  }) {
    const maxEntries = options.maxEntries ?? DEFAULT_MAX_CACHE_ENTRIES;
    if (!Number.isInteger(maxEntries) || maxEntries < 1) {
      throw new Error('maxEntries must be a positive integer.');
    }
    if (!Number.isFinite(options.defaultTtlMs) || options.defaultTtlMs <= 0) {
      throw new Error('defaultTtlMs must be a positive number.');
    }
    this.maxEntries = maxEntries;
    this.defaultTtlMs = options.defaultTtlMs;
    this.nowFn = options.nowFn ?? (() => Date.now());
  }

  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses += 1;
      return undefined;
    }

    if (this.nowFn() >= entry.expiresAtMs) {
      this.store.delete(key);
      this.expirations += 1;
      this.misses += 1;
      return undefined;
    }

    // Refresh recency position for true LRU behavior
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits += 1;
    return entry.value;
  }

  set(key: string, value: T, ttlMs?: number): void {
    const effectiveTtl = ttlMs ?? this.defaultTtlMs;
    if (!Number.isFinite(effectiveTtl) || effectiveTtl <= 0) {
      throw new Error('ttlMs must be a positive number.');
    }

    const now = this.nowFn();
    if (this.store.has(key)) {
      this.store.delete(key);
    }

    // Purge expired entries before evicting active LRU entries
    this.purgeExpired(now);

    while (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
      this.evictions += 1;
    }

    this.store.set(key, {
      value,
      insertedAtMs: now,
      expiresAtMs: now + effectiveTtl,
    });
  }

  delete(key: string): boolean {
    return this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  getStats(): CacheStats {
    this.purgeExpired(this.nowFn());
    const totalLookups = this.hits + this.misses;
    return {
      size: this.store.size,
      maxEntries: this.maxEntries,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      expirations: this.expirations,
      hitRatePct:
        totalLookups > 0 ? Math.round((this.hits / totalLookups) * 1000) / 10 : 0,
    };
  }

  private purgeExpired(now: number): void {
    for (const [k, entry] of this.store.entries()) {
      if (now >= entry.expiresAtMs) {
        this.store.delete(k);
        this.expirations += 1;
      }
    }
  }
}
