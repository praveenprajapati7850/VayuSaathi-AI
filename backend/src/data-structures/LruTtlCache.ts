import { systemClock, type Clock } from '../utils/clock';
import { firstMapEntry } from './cacheKey';

/** Default upper bound on cached entries per {@link LruTtlCache} instance. */
export const DEFAULT_MAX_CACHE_ENTRIES = 100;

/** Runtime telemetry snapshot reported by {@link LruTtlCache.getStats}. */
export interface CacheStats {
  readonly size: number;
  readonly maxEntries: number;
  readonly hits: number;
  readonly misses: number;
  readonly evictions: number;
  readonly expirations: number;
  readonly hitRatePct: number;
}

/** Configuration options for {@link LruTtlCache}. */
export interface LruTtlCacheOptions {
  readonly maxEntries?: number;
  readonly defaultTtlMs: number;
  readonly clock?: Clock;
}

interface CacheEntry<V> {
  readonly value: V;
  readonly expiresAtMs: number;
}

/**
 * Generic bounded True-LRU + TTL cache backed by JS `Map` insertion order.
 * Supports O(1) `get`, O(1) `set`, and O(1) LRU eviction with lazy TTL expiry on read.
 *
 * @typeParam K - Cache key type.
 * @typeParam V - Cached payload type.
 */
export class LruTtlCache<K, V> {
  private readonly store = new Map<K, CacheEntry<V>>();
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;
  private readonly clock: Clock;

  private hits = 0;
  private misses = 0;
  private evictions = 0;
  private expirations = 0;

  /**
   * Constructs a bounded LRU + TTL cache with injectable clock.
   *
   * @param options - Capacity, default TTL (ms), and optional clock override.
   */
  constructor(options: LruTtlCacheOptions) {
    const maxEntries = options.maxEntries ?? DEFAULT_MAX_CACHE_ENTRIES;
    if (!Number.isInteger(maxEntries) || maxEntries < 1) {
      throw new RangeError('maxEntries must be a positive integer.');
    }
    if (!Number.isFinite(options.defaultTtlMs) || options.defaultTtlMs <= 0) {
      throw new RangeError('defaultTtlMs must be a positive finite number.');
    }
    this.maxEntries = maxEntries;
    this.defaultTtlMs = options.defaultTtlMs;
    this.clock = options.clock ?? systemClock;
  }

  /**
   * Retrieves a value if present and unexpired, promoting it to most-recently-used.
   * Expired entries are evicted lazily on read.
   *
   * @param key - Cache lookup key.
   * @returns Cached value or `undefined` on miss/expiry.
   * @complexity Time: O(1), Space: O(1).
   */
  get(key: K): V | undefined {
    const entry = this.store.get(key);
    if (entry === undefined) {
      this.misses += 1;
      return undefined;
    }

    if (this.clock.nowMs() >= entry.expiresAtMs) {
      this.store.delete(key);
      this.expirations += 1;
      this.misses += 1;
      return undefined;
    }

    // Refresh recency position in O(1) via Map insertion order
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits += 1;
    return entry.value;
  }

  /**
   * Inserts or updates a key with optional per-entry TTL, evicting the least-recently-used
   * entry in O(1) when at capacity (strictly avoiding O(n) scans during writes).
   *
   * @param key - Cache key.
   * @param value - Value to store.
   * @param ttlMs - Optional override TTL in milliseconds.
   * @complexity Time: O(1), Space: O(1).
   */
  set(key: K, value: V, ttlMs?: number): void {
    const effectiveTtl = ttlMs ?? this.defaultTtlMs;
    if (!Number.isFinite(effectiveTtl) || effectiveTtl <= 0) {
      throw new RangeError('ttlMs must be a positive finite number.');
    }

    const now = this.clock.nowMs();
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const [oldestKey, oldestEntry] = firstMapEntry(this.store);
      this.store.delete(oldestKey);
      if (now >= oldestEntry.expiresAtMs) {
        this.expirations += 1;
      } else {
        this.evictions += 1;
      }
    }

    this.store.set(key, {
      value,
      expiresAtMs: now + effectiveTtl,
    });
  }

  /**
   * Deletes a single key in O(1).
   *
   * @param key - Cache key to remove.
   * @returns True if the key existed and was removed.
   * @complexity Time: O(1), Space: O(1).
   */
  delete(key: K): boolean {
    return this.store.delete(key);
  }

  /**
   * Removes all cached entries.
   *
   * @complexity Time: O(1), Space: O(1).
   */
  clear(): void {
    this.store.clear();
  }

  /**
   * Explicitly sweeps expired entries (invoked on-demand by maintenance or health checks).
   *
   * @returns Number of expired entries removed.
   * @complexity Time: O(n), Space: O(1).
   */
  pruneExpired(): number {
    const now = this.clock.nowMs();
    let removed = 0;
    for (const [key, entry] of this.store.entries()) {
      if (now >= entry.expiresAtMs) {
        this.store.delete(key);
        this.expirations += 1;
        removed += 1;
      }
    }
    return removed;
  }

  /**
   * Returns current cache utilization and hit-rate metrics after pruning expired keys.
   *
   * @returns Snapshot of {@link CacheStats}.
   * @complexity Time: O(n) for exact live size reporting, Space: O(1).
   */
  getStats(): CacheStats {
    this.pruneExpired();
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
}
