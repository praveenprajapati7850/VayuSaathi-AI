/**
 * Injectable clock abstraction eliminating direct `Date.now()` / `new Date()` calls
 * inside domain logic, caches, rate limiters, and services for deterministic testing.
 */
export interface Clock {
  /** Returns current Unix epoch time in milliseconds. */
  nowMs(): number;
  /** Returns current UTC timestamp in ISO-8601 format. */
  nowIso(): string;
}

/** Production system clock backed by `Date.now()`. */
export const systemClock: Clock = Object.freeze({
  nowMs: () => Date.now(),
  nowIso: () => new Date().toISOString(),
});

/**
 * Creates a controllable fake clock for deterministic unit and integration tests.
 *
 * @param initialMs - Starting epoch milliseconds.
 * @returns Clock with `advance(ms)` and `set(ms)` mutators.
 * @complexity Time: O(1), Space: O(1).
 */
export function createMutableClock(initialMs: number): Clock & {
  advance(deltaMs: number): void;
  set(nextMs: number): void;
} {
  let currentMs = initialMs;
  return {
    nowMs: () => currentMs,
    nowIso: () => new Date(currentMs).toISOString(),
    advance: (deltaMs: number) => {
      currentMs += deltaMs;
    },
    set: (nextMs: number) => {
      currentMs = nextMs;
    },
  };
}
