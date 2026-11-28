import { POLLUTANT_SPECS } from '../constants/cpcb';
import type { PollutantKey } from '../types/air';

/** Result of CPCB temporal averaging and coverage-rule evaluation for a single window. */
export interface RollingAverageEvaluation {
  readonly average: number | null;
  readonly validCount: number;
  readonly expectedCount: number;
  readonly minimumRequired: number;
  readonly meetsCoverageRule: boolean;
}

/**
 * Computes rolling averages for EVERY position in an hourly pollutant series in a single
 * O(n) pass using prefix sums of finite non-negative values and valid counts, enforcing
 * official Indian CPCB minimum coverage rules (16/24h or 6/8h).
 *
 * @param key - Pollutant identifier determining window size (24h or 8h) and minimum coverage.
 * @param hourlyValues - Chronological hourly concentrations (null/NaN/negative skipped).
 * @returns Array of length `hourlyValues.length` with O(1) prefix-sum rolling evaluations.
 * @complexity Time: O(n), Space: O(n) (improves over naive O(n·w) slicing per hour).
 */
export function computeRollingAverages(
  key: PollutantKey,
  hourlyValues: readonly (number | null | undefined)[],
): RollingAverageEvaluation[] {
  const spec = POLLUTANT_SPECS[key];
  const windowSize = spec.expectedHourlyReadings;
  const minimumRequired = spec.minimumHourlyReadings;
  const precision = key === 'co' ? 100 : 10;
  const count = hourlyValues.length;

  const prefixSum = new Float64Array(count + 1);
  const prefixValid = new Int32Array(count + 1);

  for (let i = 0; i < count; i++) {
    const raw = hourlyValues[i];
    const isValid = typeof raw === 'number' && Number.isFinite(raw) && raw >= 0;
    prefixSum[i + 1] = Number(prefixSum[i]) + (isValid ? raw : 0);
    prefixValid[i + 1] = Number(prefixValid[i]) + (isValid ? 1 : 0);
  }

  const results: RollingAverageEvaluation[] = [];
  for (let end = 0; end < count; end++) {
    const start = Math.max(0, end - windowSize + 1);
    const validCount = Number(prefixValid[end + 1]) - Number(prefixValid[start]);
    const sum = Number(prefixSum[end + 1]) - Number(prefixSum[start]);
    const meetsCoverageRule = validCount >= minimumRequired;
    const average = meetsCoverageRule
      ? Math.round((sum / validCount) * precision) / precision
      : null;

    results.push({
      average,
      validCount,
      expectedCount: windowSize,
      minimumRequired,
      meetsCoverageRule,
    });
  }

  return results;
}

/**
 * Evaluates the trailing CPCB averaging window (last 24h for PM/NO₂/SO₂ or last 8h for CO/O₃)
 * in O(min(n, w)) time without allocating sliced arrays.
 *
 * @param key - Pollutant identifier determining window length and minimum coverage.
 * @param hourlyValues - Chronological hourly concentrations ending at the current hour.
 * @returns Trailing window average and CPCB coverage compliance metadata.
 * @complexity Time: O(min(n, w)), Space: O(1).
 */
export function computeAveragedConcentration(
  key: PollutantKey,
  hourlyValues: readonly (number | null | undefined)[],
): RollingAverageEvaluation {
  const spec = POLLUTANT_SPECS[key];
  const windowSize = spec.expectedHourlyReadings;
  const minimumRequired = spec.minimumHourlyReadings;
  const start = Math.max(0, hourlyValues.length - windowSize);

  let sum = 0;
  let validCount = 0;

  for (let i = start; i < hourlyValues.length; i++) {
    const raw = hourlyValues[i];
    if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
      sum += raw;
      validCount += 1;
    }
  }

  const meetsCoverageRule = validCount >= minimumRequired;
  const precision = key === 'co' ? 100 : 10;

  return {
    average: meetsCoverageRule
      ? Math.round((sum / validCount) * precision) / precision
      : null,
    validCount,
    expectedCount: windowSize,
    minimumRequired,
    meetsCoverageRule,
  };
}
