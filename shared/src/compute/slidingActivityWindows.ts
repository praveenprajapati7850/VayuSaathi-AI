import { POLLUTANT_SPECS } from '../constants/cpcb';
import { TIME_CONSTANTS } from '../constants/time';
import type { ActivitySuitability, ActivityWindow } from '../types/activity';
import type { PollutantKey } from '../types/air';
import type { ParsedForecastPoint } from './activityWindowSeries';
import { atIndex } from './arrayAccess';
import { categoryFromCpcbAqi } from './cpcbSubIndex';

function classifySuitability(
  avgAqi: number,
  appliedAqiThreshold: number,
): ActivitySuitability {
  if (avgAqi <= appliedAqiThreshold) return 'Lower Forecast Exposure';
  if (avgAqi <= appliedAqiThreshold + 50)
    return 'Moderate — Caution for Sensitive Groups';
  return 'Elevated — Limit Outdoor Exertion';
}

function decrementDominant(
  counts: Map<PollutantKey, number>,
  key: PollutantKey | null,
): void {
  if (key === null) return;
  const prevCount = Number(counts.get(key));
  if (prevCount <= 1) counts.delete(key);
  else counts.set(key, prevCount - 1);
}

/**
 * Extracts all contiguous fixed-length forecast windows in a single O(n) pass using a
 * two-pointer sliding window with incremental AQI, PM2.5, and dominant-pollutant counters.
 * Missing hours or timestamp gaps strictly reset the window so non-consecutive records are
 * never bridged.
 *
 * @param within24h - Validated chronological points within the 24-hour horizon.
 * @param windowSize - Number of consecutive forecast points per candidate window.
 * @param expectedStepMs - Expected step spacing in milliseconds.
 * @param appliedAqiThreshold - Household sensitivity-calibrated AQI threshold.
 * @returns Candidate contiguous windows plus counts of missing/gap disruptions.
 * @complexity Time: O(n), Space: O(n) (improves over naive O(n·w) slicing per window).
 */
export function buildContiguousActivityWindows(
  within24h: readonly ParsedForecastPoint[],
  windowSize: number,
  expectedStepMs: number,
  appliedAqiThreshold: number,
): {
  windows: ActivityWindow[];
  missingHoursCount: number;
  gapDisruptions: number;
} {
  const windows: ActivityWindow[] = [];
  let missingHoursCount = 0;
  let gapDisruptions = 0;

  let left = 0;
  let aqiSum = 0;
  let pm25Sum = 0;
  let pm25Count = 0;
  const dominantCounts = new Map<PollutantKey, number>();

  const resetWindow = (nextLeft: number): void => {
    left = nextLeft;
    aqiSum = 0;
    pm25Sum = 0;
    pm25Count = 0;
    dominantCounts.clear();
  };

  for (let right = 0; right < within24h.length; right++) {
    const curr = atIndex(within24h, right);

    if (curr.aqi === null) {
      missingHoursCount += 1;
      resetWindow(right + 1);
      continue;
    }

    if (right > left) {
      const prev = atIndex(within24h, right - 1);
      if (
        Math.abs(curr.ms - prev.ms - expectedStepMs) >
        TIME_CONSTANTS.CONTIGUITY_TOLERANCE_MS
      ) {
        gapDisruptions += 1;
        resetWindow(right);
      }
    }

    aqiSum += curr.aqi;
    if (curr.point.pm25 !== null && Number.isFinite(curr.point.pm25)) {
      pm25Sum += curr.point.pm25;
      pm25Count += 1;
    }
    if (curr.dominant !== null) {
      dominantCounts.set(curr.dominant, (dominantCounts.get(curr.dominant) ?? 0) + 1);
    }

    if (right - left + 1 === windowSize) {
      const startItem = atIndex(within24h, left);
      const avgAqi = Math.round(aqiSum / windowSize);
      const avgPm25 = pm25Count > 0 ? Math.round((pm25Sum / pm25Count) * 10) / 10 : null;
      const durationHours =
        Math.round(((windowSize * expectedStepMs) / TIME_CONSTANTS.MS_PER_HOUR) * 10) /
        10;

      windows.push({
        startIso: startItem.point.timeIso,
        endIso: curr.point.timeIso,
        startLabel: startItem.point.hourLabel,
        endLabel: curr.point.hourLabel,
        durationHours,
        avgPm25,
        avgAqi,
        dominantPollutants: [...dominantCounts.keys()],
        category: categoryFromCpcbAqi(avgAqi),
        suitability: classifySuitability(avgAqi, appliedAqiThreshold),
        exposureReductionVsWorstPct: null,
      });

      aqiSum -= Number(startItem.aqi);
      if (startItem.point.pm25 !== null && Number.isFinite(startItem.point.pm25)) {
        pm25Sum -= startItem.point.pm25;
        pm25Count -= 1;
      }
      decrementDominant(dominantCounts, startItem.dominant);
      left += 1;
    }
  }

  return { windows, missingHoursCount, gapDisruptions };
}

/**
 * Formats a pollutant conflict disclosure when PM2.5 troughs coincide with elevated O₃/NO₂.
 *
 * @param dominantPollutants - Dominant pollutant keys observed inside the best window.
 * @returns Human-readable conflict note or `null` when no secondary pollutant conflict exists.
 * @complexity Time: O(p), Space: O(p).
 */
export function buildPollutantConflictNote(
  dominantPollutants: readonly PollutantKey[],
): string | null {
  const nonPmDominants = dominantPollutants.filter(
    (key) => key !== 'pm25' && key !== 'pm10',
  );
  if (nonPmDominants.length === 0) return null;
  const labels = nonPmDominants.map((key) => POLLUTANT_SPECS[key].label).join(' / ');
  return `Note: During the lowest overall window, ${labels} is a primary driver even if PM2.5 dips. Composite AQI accounts for all available pollutants.`;
}

/**
 * Annotates sorted activity windows with percentage AQI reduction relative to the peak window.
 *
 * @param sortedWindows - Windows sorted ascending by average AQI.
 * @param worstAqi - Average AQI of the highest-exposure window.
 * @returns Enriched windows carrying `exposureReductionVsWorstPct`.
 * @complexity Time: O(m), Space: O(m).
 */
export function enrichWindowsWithReduction(
  sortedWindows: readonly ActivityWindow[],
  worstAqi: number,
): ActivityWindow[] {
  const enriched: ActivityWindow[] = [];
  for (const win of sortedWindows) {
    const reduction =
      worstAqi > 0
        ? Math.max(0, Math.round(((worstAqi - win.avgAqi) / worstAqi) * 100))
        : 0;
    enriched.push({
      startIso: win.startIso,
      endIso: win.endIso,
      startLabel: win.startLabel,
      endLabel: win.endLabel,
      durationHours: win.durationHours,
      avgPm25: win.avgPm25,
      avgAqi: win.avgAqi,
      dominantPollutants: win.dominantPollutants,
      category: win.category,
      suitability: win.suitability,
      exposureReductionVsWorstPct: reduction,
    });
  }
  return enriched;
}
