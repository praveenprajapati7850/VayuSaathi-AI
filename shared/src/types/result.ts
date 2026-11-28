/**
 * Discriminated union representing either a successful value or a typed domain error.
 * Preferred over throwing raw strings for expected validation or operational failures.
 */
export type Result<T, E> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

/**
 * Wraps a computed value into a successful {@link Result}.
 *
 * @param value - Computed payload.
 * @returns Success result variant.
 */
export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

/**
 * Wraps a typed error payload into a failed {@link Result}.
 *
 * @param error - Structured domain error.
 * @returns Failure result variant.
 */
export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

/**
 * Type guard checking whether a {@link Result} holds a success value.
 *
 * @param result - Result instance to inspect.
 * @returns True when `result.ok` is `true`.
 */
export function isOk<T, E>(
  result: Result<T, E>,
): result is { readonly ok: true; readonly value: T } {
  return result.ok;
}

/**
 * Type guard checking whether a {@link Result} holds an error.
 *
 * @param result - Result instance to inspect.
 * @returns True when `result.ok` is `false`.
 */
export function isErr<T, E>(
  result: Result<T, E>,
): result is { readonly ok: false; readonly error: E } {
  return !result.ok;
}
