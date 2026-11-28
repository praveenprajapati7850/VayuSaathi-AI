import { createHash } from 'node:crypto';

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Deterministic deep-sorted canonical JSON serialization so equivalent payloads produce
 * identical SHA-256 digests regardless of object property insertion order.
 *
 * @param value - Arbitrary JSON-serializable payload.
 * @returns Canonical deterministic JSON string.
 * @complexity Time: O(n log n) across object keys, Space: O(n).
 */
export function canonicalizeForHash(value: unknown): string {
  if (value === null || value === undefined) {
    return String(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeForHash(item)).join(',')}]`;
  }
  if (isPlainRecord(value)) {
    const sortedKeys = Object.keys(value).sort();
    const pairs = sortedKeys.map(
      (key) => `${JSON.stringify(key)}:${canonicalizeForHash(value[key])}`,
    );
    return `{${pairs.join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * Builds a privacy-preserving SHA-256 cache key so raw coordinates, household profile
 * attributes, or free-text user notes are never stored verbatim in cache keys.
 *
 * @param namespace - Logical cache namespace prefix (e.g., `air-quality`, `gemini-routine`).
 * @param payload - Structured payload hashed canonically.
 * @returns Namespaced hex SHA-256 cache key.
 * @complexity Time: O(n log n), Space: O(n).
 */
export function buildSha256CacheKey(namespace: string, payload: unknown): string {
  const canonical = `${namespace}:${canonicalizeForHash(payload)}`;
  const digest = createHash('sha256').update(canonical).digest('hex');
  return `${namespace}:${digest}`;
}

/**
 * Returns the first `[key, value]` pair from a non-empty `Map` in O(1), throwing a
 * `RangeError` if the map is empty so callers avoid dead branches or unsafe assertions.
 *
 * @param map - Non-empty `ReadonlyMap`.
 * @returns Oldest `[key, value]` tuple.
 * @complexity Time: O(1), Space: O(1).
 */
export function firstMapEntry<K, V>(map: ReadonlyMap<K, V>): [K, V] {
  const first = map.entries().next();
  if (first.done) {
    throw new RangeError('Cannot read oldest entry from an empty Map.');
  }
  return first.value;
}
