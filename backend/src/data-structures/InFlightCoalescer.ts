/**
 * Generic request coalescer (`Map<K, Promise<V>>`) that deduplicates concurrent identical
 * asynchronous operations (e.g., upstream Open-Meteo or Gemini calls) so callers share a
 * single in-flight Promise. Always removes the entry in `finally` regardless of outcome.
 *
 * @typeParam K - Coalescing key type.
 * @typeParam V - Resolved value type.
 */
export class InFlightCoalescer<K, V> {
  private readonly inflight = new Map<K, Promise<V>>();

  /** Current number of active in-flight promises. */
  get activeCount(): number {
    return this.inflight.size;
  }

  /**
   * Executes `factory` if no promise for `key` is currently in-flight, or attaches to
   * the existing promise in O(1) time. Cleans up the map entry upon settlement.
   *
   * @param key - Deduplication key.
   * @param factory - Async producer invoked at most once per concurrent batch for `key`.
   * @returns Shared Promise resolving or rejecting with `factory`'s outcome.
   * @complexity Time: O(1), Space: O(active concurrent keys).
   */
  run(key: K, factory: () => Promise<V>): Promise<V> {
    const existing = this.inflight.get(key);
    if (existing !== undefined) {
      return existing;
    }

    const promise = Promise.resolve()
      .then(factory)
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    return promise;
  }
}
