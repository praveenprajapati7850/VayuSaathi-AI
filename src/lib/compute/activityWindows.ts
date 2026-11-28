import type {
  ActivitySuitability,
  ActivityWindow,
  ActivityWindowAnalysis,
  CpcbCategory,
  HourlyAirQualityPoint,
  PollutantKey,
  SensitivityGroup,
} from '../../types/vayu';
import { categoryFromCpcbAqi } from './cpcb';

const MEDICAL_SAFETY_DISCLAIMER =
  'Lower forecast exposure reflects relative predicted air-quality variation only and does not constitute medical safety or clinical clearance.';

const HIGH_SENSITIVITY_GROUPS: SensitivityGroup[] = [
  'children',
  'seniors',
  'asthma-respiratory',
];

function parseIsoTimestampMs(iso: string): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const normalized =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(iso) ? `${iso}Z` : iso;
  const ms = Date.parse(normalized);
  return Number.isFinite(ms) ? ms : null;
}

function classifySuitability(
  avgAqi: number,
  threshold: number,
): ActivitySuitability {
  if (avgAqi <= Math.min(100, threshold)) {
    return 'Lower Forecast Exposure';
  }
  if (avgAqi <= threshold) {
    return 'Moderate — Caution for Sensitive Groups';
  }
  return 'Elevated — Limit Outdoor Exertion';
}

export interface ActivityWindowOptions {
  windowSizeHours?: number;
  sensitivityGroups?: SensitivityGroup[];
}

/**
 * Ranks genuinely contiguous forecast windows strictly from timestamp-validated records.
 */
export function analyzeForecastActivityWindows(
  hourly: HourlyAirQualityPoint[],
  optionsOrWindowHours: number | ActivityWindowOptions = 2,
): ActivityWindowAnalysis {
  const options: ActivityWindowOptions =
    typeof optionsOrWindowHours === 'number'
      ? { windowSizeHours: optionsOrWindowHours }
      : optionsOrWindowHours;

  const windowSizeHours = Math.max(1, Math.floor(options.windowSizeHours ?? 2));
  const sensitivityGroups = options.sensitivityGroups ?? [];
  const sensitivityAdjusted = sensitivityGroups.some((g) =>
    HIGH_SENSITIVITY_GROUPS.includes(g),
  );
  const appliedAqiThreshold = sensitivityAdjusted ? 100 : 150;

  const dataQualityWarnings: string[] = [];
  const seenTimestamps = new Set<number>();

  interface TimestampedPoint {
    point: HourlyAirQualityPoint;
    ms: number;
    hasValidAqi: boolean;
  }

  const parsedSeries: TimestampedPoint[] = [];
  let invalidTimestampCount = 0;
  let duplicateTimestampCount = 0;

  for (const point of hourly.slice(0, 48)) {
    const ms = parseIsoTimestampMs(point.timeIso);
    if (ms === null) {
      invalidTimestampCount += 1;
      continue;
    }
    if (seenTimestamps.has(ms)) {
      duplicateTimestampCount += 1;
      continue;
    }
    seenTimestamps.add(ms);
    const hasValidAqi =
      point.estimatedAqi !== null &&
      Number.isFinite(point.estimatedAqi) &&
      point.estimatedAqi >= 0;

    parsedSeries.push({ point, ms, hasValidAqi });
  }

  if (invalidTimestampCount > 0) {
    dataQualityWarnings.push(
      `Excluded ${invalidTimestampCount} forecast record(s) with unparseable timestamps.`,
    );
  }
  if (duplicateTimestampCount > 0) {
    dataQualityWarnings.push(
      `Deduplicated ${duplicateTimestampCount} duplicate forecast timestamp(s).`,
    );
  }

  parsedSeries.sort((a, b) => a.ms - b.ms);

  const startMs = parsedSeries[0]?.ms ?? null;
  const within24h =
    startMs !== null
      ? parsedSeries.filter((item) => item.ms - startMs < 24 * 60 * 60 * 1000)
      : [];

  if (within24h.length < 2) {
    return {
      hasLowerExposureOutdoorWindow: false,
      appliedAqiThreshold,
      sensitivityAdjusted,
      bestWindow: null,
      worstWindow: null,
      allWindows: [],
      peakHourLabel: null,
      cleanestHourLabel: null,
      detectedResolutionMinutes: null,
      dataQualityWarnings,
      pollutantConflictNote: null,
      medicalSafetyDisclaimer: MEDICAL_SAFETY_DISCLAIMER,
      summaryReason:
        'Insufficient valid timestamped forecast points to evaluate contiguous outdoor windows.',
    };
  }

  const deltaCounts = new Map<number, number>();
  for (let i = 1; i < within24h.length; i++) {
    const diffMin = Math.round((within24h[i].ms - within24h[i - 1].ms) / 60000);
    if (diffMin > 0) {
      deltaCounts.set(diffMin, (deltaCounts.get(diffMin) ?? 0) + 1);
    }
  }
  let detectedResolutionMinutes: number | null = null;
  let bestDeltaFreq = 0;
  for (const [delta, freq] of deltaCounts.entries()) {
    if (freq > bestDeltaFreq) {
      bestDeltaFreq = freq;
      detectedResolutionMinutes = delta;
    }
  }

  const isHourly = detectedResolutionMinutes === 60;
  if (detectedResolutionMinutes !== null && !isHourly) {
    dataQualityWarnings.push(
      `Forecast spacing is ${detectedResolutionMinutes}-minute resolution rather than 60-minute hourly intervals; window durations reflect actual timestamp spans.`,
    );
  }

  const expectedStepMs = (detectedResolutionMinutes ?? 60) * 60 * 1000;
  const pointsPerWindow = isHourly
    ? windowSizeHours
    : Math.max(1, Math.round((windowSizeHours * 60) / (detectedResolutionMinutes ?? 60)));

  let gapSkippedCount = 0;
  const windows: ActivityWindow[] = [];

  for (let i = 0; i <= within24h.length - pointsPerWindow; i++) {
    const slice = within24h.slice(i, i + pointsPerWindow);

    if (slice.some((item) => !item.hasValidAqi)) {
      gapSkippedCount += 1;
      continue;
    }

    let isContiguous = true;
    for (let j = 1; j < slice.length; j++) {
      const stepDiff = Math.abs(slice[j].ms - slice[j - 1].ms - expectedStepMs);
      if (stepDiff > 2 * 60 * 1000) {
        isContiguous = false;
        break;
      }
    }
    if (!isContiguous) {
      gapSkippedCount += 1;
      continue;
    }

    const avgAqi = Math.round(
      slice.reduce((acc, item) => acc + (item.point.estimatedAqi ?? 0), 0) /
        slice.length,
    );

    const validPm25 = slice
      .map((item) => item.point.pm25)
      .filter((v): v is number => v !== null && Number.isFinite(v));
    const avgPm25 =
      validPm25.length === slice.length
        ? Math.round(
            (validPm25.reduce((sum, v) => sum + v, 0) / validPm25.length) * 10,
          ) / 10
        : null;

    const dominantSet = new Set<PollutantKey>();
    for (const item of slice) {
      if (item.point.dominantPollutant) {
        dominantSet.add(item.point.dominantPollutant);
      }
    }

    const durationHours =
      Math.round(
        ((slice[slice.length - 1].ms - slice[0].ms + expectedStepMs) /
          (60 * 60 * 1000)) *
          10,
      ) / 10;

    const category: CpcbCategory = categoryFromCpcbAqi(avgAqi);

    windows.push({
      startIso: slice[0].point.timeIso,
      endIso: slice[slice.length - 1].point.timeIso,
      startLabel: slice[0].point.hourLabel,
      endLabel: slice[slice.length - 1].point.hourLabel,
      durationHours,
      avgPm25,
      avgAqi,
      dominantPollutants: Array.from(dominantSet),
      category,
      suitability: classifySuitability(avgAqi, appliedAqiThreshold),
      exposureReductionVsWorstPct: null,
    });
  }

  if (gapSkippedCount > 0) {
    dataQualityWarnings.push(
      `Skipped ${gapSkippedCount} candidate window(s) due to missing pollutant values or non-contiguous timestamp gaps.`,
    );
  }

  if (windows.length === 0) {
    return {
      hasLowerExposureOutdoorWindow: false,
      appliedAqiThreshold,
      sensitivityAdjusted,
      bestWindow: null,
      worstWindow: null,
      allWindows: [],
      peakHourLabel: null,
      cleanestHourLabel: null,
      detectedResolutionMinutes,
      dataQualityWarnings,
      pollutantConflictNote: null,
      medicalSafetyDisclaimer: MEDICAL_SAFETY_DISCLAIMER,
      summaryReason:
        'No contiguous forecast windows with complete pollutant data were found across the next 24 hours.',
    };
  }

  const sortedWindows = [...windows].sort(
    (a, b) => a.avgAqi - b.avgAqi || (a.avgPm25 ?? 9999) - (b.avgPm25 ?? 9999),
  );
  const bestWindow = sortedWindows[0];
  const worstWindow = sortedWindows[sortedWindows.length - 1];

  const maxAqi = worstWindow.avgAqi;
  for (const w of windows) {
    w.exposureReductionVsWorstPct =
      maxAqi > 0
        ? Math.max(0, Math.round(((maxAqi - w.avgAqi) / maxAqi) * 100))
        : 0;
  }

  const validPoints = within24h.filter((item) => item.hasValidAqi);
  const sortedByAqi = [...validPoints].sort(
    (a, b) => (a.point.estimatedAqi ?? 0) - (b.point.estimatedAqi ?? 0),
  );
  const cleanestHourLabel = sortedByAqi[0]?.point.hourLabel ?? null;
  const peakHourLabel = sortedByAqi[sortedByAqi.length - 1]?.point.hourLabel ?? null;

  const distinctDominants = new Set<PollutantKey>();
  for (const item of validPoints) {
    if (item.point.dominantPollutant) {
      distinctDominants.add(item.point.dominantPollutant);
    }
  }

  let pollutantConflictNote: string | null = null;
  const pm25Windows = windows.filter((w) => w.avgPm25 !== null);
  if (pm25Windows.length >= 2) {
    const lowestPm25Window = [...pm25Windows].sort(
      (a, b) => (a.avgPm25 ?? 9999) - (b.avgPm25 ?? 9999),
    )[0];
    if (
      lowestPm25Window &&
      lowestPm25Window.startIso !== bestWindow.startIso &&
      lowestPm25Window.avgAqi > bestWindow.avgAqi
    ) {
      const conflictingPollutants = lowestPm25Window.dominantPollutants
        .filter((p) => p !== 'pm25')
        .join(', ');
      pollutantConflictNote = `Pollutant trade-off detected: ${lowestPm25Window.startLabel}–${lowestPm25Window.endLabel} has lower PM2.5 (${lowestPm25Window.avgPm25} µg/m³), but higher composite AQI (${lowestPm25Window.avgAqi}) driven by ${conflictingPollutants || 'non-PM2.5 pollutants'}. Ranking prioritizes lowest overall multi-pollutant AQI.`;
    }
  } else if (distinctDominants.size > 1) {
    pollutantConflictNote = `Dominant pollutant shifts across the 24h forecast (${Array.from(distinctDominants).join(', ')}); windows are ranked by composite CPCB AQI rather than PM2.5 alone.`;
  }

  const hasLowerExposureOutdoorWindow = bestWindow.avgAqi <= appliedAqiThreshold;

  let summaryReason: string;
  if (!hasLowerExposureOutdoorWindow) {
    const groupText = sensitivityAdjusted
      ? `your higher-sensitivity household threshold (AQI ≤ ${appliedAqiThreshold})`
      : `the general outdoor caution threshold (AQI ≤ ${appliedAqiThreshold})`;
    summaryReason = `All contiguous forecast windows over the next 24h exceed ${groupText}; the lowest-exposure window still averages indicative AQI ${bestWindow.avgAqi} (${bestWindow.category}). Limit outdoor exertion and prioritize indoor protection.`;
  } else if (
    worstWindow &&
    bestWindow.exposureReductionVsWorstPct !== null &&
    bestWindow.exposureReductionVsWorstPct > 0
  ) {
    summaryReason = `Lowest predicted composite exposure occurs between ${bestWindow.startLabel} and ${bestWindow.endLabel} (indicative AQI ${bestWindow.avgAqi} · ${bestWindow.category}${bestWindow.avgPm25 !== null ? `, PM2.5 ${bestWindow.avgPm25} µg/m³` : ''}), approximately ${bestWindow.exposureReductionVsWorstPct}% lower index than the peak forecast window (${worstWindow.startLabel}–${worstWindow.endLabel}).`;
  } else {
    summaryReason = `Forecast conditions remain relatively steady across contiguous windows around indicative AQI ${bestWindow.avgAqi} (${bestWindow.category}).`;
  }

  return {
    hasLowerExposureOutdoorWindow,
    appliedAqiThreshold,
    sensitivityAdjusted,
    bestWindow,
    worstWindow,
    allWindows: windows,
    peakHourLabel,
    cleanestHourLabel,
    detectedResolutionMinutes,
    dataQualityWarnings,
    pollutantConflictNote,
    medicalSafetyDisclaimer: MEDICAL_SAFETY_DISCLAIMER,
    summaryReason,
  };
}
