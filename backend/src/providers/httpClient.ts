import { TIME_CONSTANTS } from '@vayu/shared';
import { systemClock, type Clock } from '../utils/clock';

/** Upstream HTTP deadline constants in milliseconds. */
export const PROVIDER_TIMEOUTS_MS = Object.freeze({
  DEFAULT: 7_000,
  GEOCODING: 6_000,
  AIR_AND_WEATHER: 8_000,
  OPENAQ: 4_500,
});

/** OpenAQ v3 lookup radius in meters (15 km). */
export const OPENAQ_SEARCH_RADIUS_METERS = '15000';

/**
 * Rounds a finite numeric measurement to 1 decimal place, returning `null` if invalid.
 *
 * @param value - Raw upstream numeric reading.
 * @returns Rounded number or `null`.
 * @complexity Time: O(1), Space: O(1).
 */
export function roundToOne(value: number | null | undefined): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }
  return Math.round(value * 10) / 10;
}

/**
 * Converts carbon monoxide concentration from µg/m³ to mg/m³ rounded to 2 decimal places,
 * matching official Indian CPCB NAQI CO breakpoint units.
 *
 * @param coUgM3 - Carbon monoxide in µg/m³.
 * @returns Carbon monoxide in mg/m³, or `null` when missing/negative/non-finite.
 * @complexity Time: O(1), Space: O(1).
 */
export function convertCoUgToMg(coUgM3: number | null | undefined): number | null {
  if (coUgM3 === null || coUgM3 === undefined || !Number.isFinite(coUgM3) || coUgM3 < 0) {
    return null;
  }
  return Math.round((coUgM3 / 1000) * 100) / 100;
}

/**
 * Evaluates whether an ISO-8601 observation timestamp exceeds the staleness threshold.
 *
 * @param isoString - Observation timestamp in ISO-8601 format.
 * @param maxAgeMs - Maximum acceptable age in ms (defaults to 6 hours).
 * @param clock - Injectable clock supplying current epoch ms.
 * @returns True when timestamp is missing, unparseable, or older than `maxAgeMs`.
 * @complexity Time: O(1), Space: O(1).
 */
export function isTimestampStale(
  isoString: string | null | undefined,
  maxAgeMs: number = TIME_CONSTANTS.MAX_STATION_AGE_MS,
  clock: Clock = systemClock,
): boolean {
  if (!isoString) return true;
  const parsed = Date.parse(isoString);
  if (!Number.isFinite(parsed)) return true;
  return clock.nowMs() - parsed > maxAgeMs;
}

/**
 * Executes an HTTP GET request with an `AbortController` deadline and JSON Accept header.
 *
 * @param url - Target HTTPS endpoint URL.
 * @param timeoutMs - Request deadline in milliseconds.
 * @param headers - Optional additional request headers.
 * @param fetchFn - Injectable `fetch` implementation.
 * @returns Raw `Response` from upstream.
 * @complexity Time: O(1) client overhead, Space: O(1).
 */
export async function fetchWithTimeout(
  url: string,
  timeoutMs: number = PROVIDER_TIMEOUTS_MS.DEFAULT,
  headers?: Readonly<Record<string, string>>,
  fetchFn: typeof fetch = fetch,
): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...headers,
      },
    });
  } finally {
    clearTimeout(timer);
  }
}
