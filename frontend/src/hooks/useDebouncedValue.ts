import { useEffect, useState } from 'react';

/**
 * Returns a debounced copy of `value` that only updates after `delayMs` of inactivity.
 * Used to throttle location search queries without firing redundant network requests.
 *
 * @typeParam T - Debounced value type.
 * @param value - Input state value.
 * @param delayMs - Quiet period in milliseconds.
 * @returns Debounced value.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
