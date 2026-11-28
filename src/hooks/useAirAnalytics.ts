import { useMemo } from 'react';
import {
  analyzeForecastActivityWindows,
  assessAtmosphericStagnation,
} from '../lib/aqiCompute';
import type {
  ActivityWindowAnalysis,
  AirQualitySnapshot,
  AtmosphericStagnationAssessment,
  SensitivityGroup,
} from '../types/vayu';
import { isSnapshotStale } from '../utils/aqiStyles';

export interface AirAnalyticsResult {
  ambientPm25: number | null;
  windowAnalysis: ActivityWindowAnalysis | null;
  stagnation: AtmosphericStagnationAssessment | null;
  snapshotIsStale: boolean;
}

/**
 * Reusable analytics hook deriving memoized non-stale PM2.5, contiguous forecast window analysis,
 * atmospheric stagnation risk, and freshness status from an AirQualitySnapshot.
 */
export function useAirAnalytics(
  snapshot: AirQualitySnapshot | null,
  sensitivityGroups: SensitivityGroup[] = [],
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
      sensitivityGroups,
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
