import { TIME_CONSTANTS } from '../constants/time';
import type { HourlyAirQualityPoint, PollutantKey } from '../types/air';
import { computeCpcbSubIndex } from './cpcbSubIndex';

/** Validated hourly forecast record with parsed epoch milliseconds and resolved AQI. */
export interface ParsedForecastPoint {
  readonly point: HourlyAirQualityPoint;
  readonly ms: number;
  readonly aqi: number | null;
  readonly dominant: PollutantKey | null;
}

/** Output of timestamp validation and resolution inspection across a forecast series. */
export interface ValidatedForecastSeries {
  readonly within24h: readonly ParsedForecastPoint[];
  readonly detectedResolutionMinutes: number | null;
  readonly dataQualityWarnings: string[];
}

function resolvePointComposite(point: HourlyAirQualityPoint): {
  aqi: number | null;
  dominant: PollutantKey | null;
} {
  if (point.estimatedAqi !== null && Number.isFinite(point.estimatedAqi)) {
    return { aqi: Math.round(point.estimatedAqi), dominant: point.dominantPollutant };
  }

  const coMg =
    point.coUgM3 !== null && Number.isFinite(point.coUgM3) && point.coUgM3 >= 0
      ? point.coUgM3 / 1000
      : null;

  const candidates: readonly (readonly [PollutantKey, number | null])[] = [
    ['pm25', point.pm25],
    ['pm10', point.pm10],
    ['no2', point.no2],
    ['o3', point.o3],
    ['so2', point.so2],
    ['co', coMg],
  ];

  let bestAqi: number | null = null;
  let bestKey: PollutantKey | null = null;
  for (const [key, val] of candidates) {
    const sub = computeCpcbSubIndex(key, val);
    if (sub !== null && (bestAqi === null || sub > bestAqi)) {
      bestAqi = sub;
      bestKey = key;
    }
  }
  return { aqi: bestAqi, dominant: bestKey };
}

function detectResolutionMinutes(
  within24h: readonly ParsedForecastPoint[],
): number | null {
  const deltaCounts = new Map<number, number>();
  let prevMs: number | null = null;
  for (const item of within24h) {
    if (prevMs !== null) {
      const diffMin = Math.max(
        1,
        Math.round((item.ms - prevMs) / TIME_CONSTANTS.MS_PER_MINUTE),
      );
      deltaCounts.set(diffMin, (deltaCounts.get(diffMin) ?? 0) + 1);
    }
    prevMs = item.ms;
  }

  let detected: number | null = null;
  let topCount = 0;
  for (const [minutes, count] of deltaCounts.entries()) {
    if (count > topCount) {
      topCount = count;
      detected = minutes;
    }
  }
  return detected;
}

/**
 * Validates timestamps, removes duplicates using an O(1) `Set`, restricts to the 24-hour
 * forecast horizon, and detects the dominant sampling resolution in a single linear pass.
 *
 * @param hourlyForecast - Raw hourly forecast records.
 * @returns Validated chronological points, detected step in minutes, and quality warnings.
 * @complexity Time: O(n) when pre-sorted (O(n log n) if unsorted), Space: O(n).
 */
export function validateAndNormalizeForecastSeries(
  hourlyForecast: readonly HourlyAirQualityPoint[],
): ValidatedForecastSeries {
  const dataQualityWarnings: string[] = [];
  const seenMs = new Set<number>();
  const parsed: ParsedForecastPoint[] = [];
  let invalidTimestamps = 0;
  let duplicateTimestamps = 0;
  let isAlreadySorted = true;
  let lastMs = -Infinity;

  for (const point of hourlyForecast.slice(
    0,
    TIME_CONSTANTS.MAX_FORECAST_POINTS_SCANNED,
  )) {
    const ms = Date.parse(point.timeIso);
    if (!Number.isFinite(ms)) {
      invalidTimestamps += 1;
      continue;
    }
    if (seenMs.has(ms)) {
      duplicateTimestamps += 1;
      continue;
    }
    seenMs.add(ms);
    if (ms < lastMs) isAlreadySorted = false;
    lastMs = ms;

    const resolved = resolvePointComposite(point);
    parsed.push({ point, ms, aqi: resolved.aqi, dominant: resolved.dominant });
  }

  if (invalidTimestamps > 0) {
    dataQualityWarnings.push(
      `Excluded ${invalidTimestamps} forecast record(s) with invalid timestamps.`,
    );
  }
  if (duplicateTimestamps > 0) {
    dataQualityWarnings.push(
      `Deduplicated ${duplicateTimestamps} duplicate forecast timestamp(s).`,
    );
  }

  if (!isAlreadySorted) {
    parsed.sort((a, b) => a.ms - b.ms);
  }

  const first = parsed[0];
  if (first === undefined) {
    return { within24h: [], detectedResolutionMinutes: null, dataQualityWarnings };
  }

  const horizonEndMs =
    first.ms + TIME_CONSTANTS.HOURS_PER_DAY * TIME_CONSTANTS.MS_PER_HOUR;
  const within24h = parsed.filter((item) => item.ms < horizonEndMs);
  const detectedResolutionMinutes = detectResolutionMinutes(within24h);

  if (
    detectedResolutionMinutes !== null &&
    detectedResolutionMinutes !== TIME_CONSTANTS.DEFAULT_RESOLUTION_MINUTES
  ) {
    dataQualityWarnings.push(
      `Forecast resolution is ${detectedResolutionMinutes}-minute intervals rather than standard 60-minute hourly steps; windows reflect contiguous observed intervals.`,
    );
  }

  return { within24h, detectedResolutionMinutes, dataQualityWarnings };
}
