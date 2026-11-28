import { ACTIVITY_WINDOW_THRESHOLDS } from '../constants/cpcb';
import { TIME_CONSTANTS } from '../constants/time';
import type { ActivityWindow, ActivityWindowAnalysis } from '../types/activity';
import type { HourlyAirQualityPoint } from '../types/air';
import type { SensitivityGroup } from '../types/profile';
import {
  validateAndNormalizeForecastSeries,
  type ParsedForecastPoint,
} from './activityWindowSeries';
import { atIndex } from './arrayAccess';
import { selectTopK } from './minHeap';
import {
  buildContiguousActivityWindows,
  buildPollutantConflictNote,
  enrichWindowsWithReduction,
} from './slidingActivityWindows';

/** Options calibrating forecast activity window discovery. */
export interface ActivityWindowOptions {
  readonly windowSizeHours?: number;
  readonly sensitivityGroups?: readonly SensitivityGroup[];
  readonly maxLowerExposureAqi?: number;
}

const MEDICAL_SAFETY_DISCLAIMER =
  'Lower forecast exposure is relative to other hours in the 24-hour forecast and does not guarantee medical safety, especially for children, older adults, or people with asthma or cardiovascular conditions.';

const HIGH_SENSITIVITY_SET: ReadonlySet<SensitivityGroup> = new Set([
  'children',
  'seniors',
  'asthma-respiratory',
]);

function buildEmptyAnalysis(params: {
  appliedAqiThreshold: number;
  sensitivityAdjusted: boolean;
  detectedResolutionMinutes: number | null;
  dataQualityWarnings: string[];
  summaryReason: string;
}): ActivityWindowAnalysis {
  return {
    hasLowerExposureOutdoorWindow: false,
    appliedAqiThreshold: params.appliedAqiThreshold,
    sensitivityAdjusted: params.sensitivityAdjusted,
    bestWindow: null,
    worstWindow: null,
    allWindows: [],
    peakHourLabel: null,
    cleanestHourLabel: null,
    detectedResolutionMinutes: params.detectedResolutionMinutes,
    dataQualityWarnings: params.dataQualityWarnings,
    pollutantConflictNote: null,
    medicalSafetyDisclaimer: MEDICAL_SAFETY_DISCLAIMER,
    summaryReason: params.summaryReason,
  };
}

function findCleanestAndPeakHours(within24h: readonly ParsedForecastPoint[]): {
  cleanestLabel: string;
  peakLabel: string;
} {
  let cleanestAqi = Infinity;
  let peakAqi = -Infinity;
  let cleanestLabel = '';
  let peakLabel = '';

  for (const item of within24h) {
    if (item.aqi === null) continue;
    if (item.aqi < cleanestAqi) {
      cleanestAqi = item.aqi;
      cleanestLabel = item.point.hourLabel;
    }
    if (item.aqi > peakAqi) {
      peakAqi = item.aqi;
      peakLabel = item.point.hourLabel;
    }
  }

  return { cleanestLabel, peakLabel };
}

function compareWindowsByAqi(a: ActivityWindow, b: ActivityWindow): number {
  return a.avgAqi - b.avgAqi;
}

/**
 * Analyzes 24-hour air-quality forecast data to rank contiguous lower-exposure outdoor
 * windows using a single-pass O(n) two-pointer sliding window and O(n log k) top-k selection.
 *
 * @param hourlyForecast - Chronological (or unsorted) forecast series.
 * @param options - Window width, household sensitivity groups, and optional threshold override.
 * @returns Ranked windows, cleanest/peak hours, pollutant conflict notes, and safety disclaimers.
 * @complexity Time: O(n log n) worst-case (O(n) sliding window + O(m log m) sort of m ≤ 24 windows), Space: O(n).
 */
export function analyzeForecastActivityWindows(
  hourlyForecast: readonly HourlyAirQualityPoint[],
  options: ActivityWindowOptions = {},
): ActivityWindowAnalysis {
  const windowSize = Math.max(1, Math.min(6, Math.round(options.windowSizeHours ?? 2)));
  const sensitivityGroups = options.sensitivityGroups ?? [];
  const hasHighSensitivity = sensitivityGroups.some((g) => HIGH_SENSITIVITY_SET.has(g));
  const appliedAqiThreshold =
    options.maxLowerExposureAqi ??
    (hasHighSensitivity
      ? ACTIVITY_WINDOW_THRESHOLDS.SENSITIVE_HOUSEHOLD_AQI
      : ACTIVITY_WINDOW_THRESHOLDS.GENERAL_HOUSEHOLD_AQI);

  const { within24h, detectedResolutionMinutes, dataQualityWarnings } =
    validateAndNormalizeForecastSeries(hourlyForecast);

  if (within24h.length < windowSize) {
    return buildEmptyAnalysis({
      appliedAqiThreshold,
      sensitivityAdjusted: hasHighSensitivity,
      detectedResolutionMinutes,
      dataQualityWarnings,
      summaryReason:
        'Insufficient valid forecast timestamps available to evaluate contiguous outdoor activity windows.',
    });
  }

  const expectedStepMs =
    (detectedResolutionMinutes ?? TIME_CONSTANTS.DEFAULT_RESOLUTION_MINUTES) *
    TIME_CONSTANTS.MS_PER_MINUTE;

  const { windows, missingHoursCount, gapDisruptions } = buildContiguousActivityWindows(
    within24h,
    windowSize,
    expectedStepMs,
    appliedAqiThreshold,
  );

  if (missingHoursCount > 0) {
    dataQualityWarnings.push(
      `${missingHoursCount} forecast hour(s) lacked valid pollutant values and were excluded rather than bridged as consecutive hours.`,
    );
  }
  if (gapDisruptions > 0) {
    dataQualityWarnings.push(
      `Detected ${gapDisruptions} timestamp gap(s) in the forecast series; non-consecutive hours were never merged into a single window.`,
    );
  }

  const bestCandidate = selectTopK(windows, 1, compareWindowsByAqi)[0];
  if (bestCandidate === undefined) {
    return buildEmptyAnalysis({
      appliedAqiThreshold,
      sensitivityAdjusted: hasHighSensitivity,
      detectedResolutionMinutes,
      dataQualityWarnings,
      summaryReason:
        'No contiguous forecast window with complete pollutant readings was available in the next 24 hours.',
    });
  }

  const sortedWindows = [...windows].sort(compareWindowsByAqi);
  const worstWindow = atIndex(sortedWindows, sortedWindows.length - 1);
  const enrichedWindows = enrichWindowsWithReduction(sortedWindows, worstWindow.avgAqi);
  const enrichedBest = atIndex(enrichedWindows, 0);
  const enrichedWorst = atIndex(enrichedWindows, enrichedWindows.length - 1);
  const hasLowerExposureOutdoorWindow = enrichedBest.avgAqi <= appliedAqiThreshold;
  const { cleanestLabel, peakLabel } = findCleanestAndPeakHours(within24h);

  const summaryReason = hasLowerExposureOutdoorWindow
    ? `Lowest predicted composite exposure occurs during ${enrichedBest.startLabel}–${enrichedBest.endLabel} (indicative AQI ${enrichedBest.avgAqi}, ${enrichedBest.category}) — ${enrichedBest.exposureReductionVsWorstPct}% lower than the peak window (${enrichedWorst.startLabel}–${enrichedWorst.endLabel}, AQI ${enrichedWorst.avgAqi}).`
    : `All contiguous ${windowSize}-step forecast windows exceed the household caution threshold of AQI ${appliedAqiThreshold} (lowest window: ${enrichedBest.startLabel}–${enrichedBest.endLabel} at indicative AQI ${enrichedBest.avgAqi}, ${enrichedBest.category}). Prefer indoor activities and limit outdoor exertion.`;

  return {
    hasLowerExposureOutdoorWindow,
    appliedAqiThreshold,
    sensitivityAdjusted: hasHighSensitivity,
    bestWindow: enrichedBest,
    worstWindow: enrichedWorst,
    allWindows: enrichedWindows,
    peakHourLabel: peakLabel,
    cleanestHourLabel: cleanestLabel,
    detectedResolutionMinutes,
    dataQualityWarnings,
    pollutantConflictNote: buildPollutantConflictNote(enrichedBest.dominantPollutants),
    medicalSafetyDisclaimer: MEDICAL_SAFETY_DISCLAIMER,
    summaryReason,
  };
}
