import { useMemo } from 'react';
import {
  analyzeForecastActivityWindows,
  assessAtmosphericStagnation,
  type ActivityWindowAnalysis,
  type AirQualitySnapshot,
  type AtmosphericStagnationAssessment,
  type SensitivityGroup,
} from '@vayu/shared';
import { isSnapshotStale } from '../../../utils/aqiStyles';

/** Memoized analytics derived from a single `AirQualitySnapshot`. */
export interface AirAnalyticsResult {
  ambientPm25: number | null;
  windowAnalysis: ActivityWindowAnalysis | null;
  stagnation: AtmosphericStagnationAssessment | null;
  snapshotIsStale: boolean;
}

/**
 * Reusable analytics hook deriving memoized non-stale PM2.5, contiguous forecast window analysis,
 * atmospheric stagnation risk, and freshness status from an `AirQualitySnapshot`.
 *
 * @param snapshot - Active air-quality snapshot or null while loading.
 * @param sensitivityGroups - Household sensitivity flags affecting AQI thresholds.
 * @param windowSizeHours - Contiguous activity window length in hours (default 2).
 * @returns Memoized analytics object recomputed only when snapshot or sensitivity changes.
 * @complexity O(n) where n is `snapshot.hourlyForecast.length`
 */
export function useAirAnalytics(
  snapshot: AirQualitySnapshot | null,
  sensitivityGroups: readonly SensitivityGroup[] = [],
  windowSizeHours = 2,
): AirAnalyticsResult {
  const ambientPm25 = useMemo<number | null>(() => {
    const pm25Entry = snapshot?.currentPollutants.find((p) => p.key === 'pm25');
    if (
      pm25Entry &&
      pm25Entry.isStale !== true &&
      pm25Entry.value !== null &&
      Number.isFinite(pm25Entry.value)
    ) {
      return pm25Entry.value;
    }
    return null;
  }, [snapshot]);

  const windowAnalysis = useMemo<ActivityWindowAnalysis | null>(() => {
    if (!snapshot) return null;
    return analyzeForecastActivityWindows(snapshot.hourlyForecast, {
      windowSizeHours,
      sensitivityGroups: [...sensitivityGroups],
    });
  }, [snapshot, sensitivityGroups, windowSizeHours]);

  const stagnation = useMemo<AtmosphericStagnationAssessment | null>(() => {
    if (!snapshot) return null;
    return assessAtmosphericStagnation(snapshot.weather, snapshot.hourlyForecast);
  }, [snapshot]);

  const snapshotIsStale = useMemo<boolean>(() => {
    if (!snapshot) return false;
    return isSnapshotStale(snapshot.fetchedAtIso);
  }, [snapshot]);

  return {
    ambientPm25,
    windowAnalysis,
    stagnation,
    snapshotIsStale,
  };
}
