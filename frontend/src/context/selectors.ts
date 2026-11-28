import { useMemo } from 'react';
import type { AirQualitySnapshot, LocationPoint } from '@vayu/shared';
import { useAppState } from './AppStateContext';

/**
 * Selector hook returning the current live air-quality snapshot, loading state, and error.
 *
 * @returns Memoized air-quality state slice.
 * @complexity O(1)
 */
export function useAirQualityState(): {
  snapshot: AirQualitySnapshot | null;
  loading: boolean;
  error: string | null;
  location: LocationPoint;
} {
  const { snapshot, loading, error, location } = useAppState();
  return useMemo(
    () => ({ snapshot, loading, error, location }),
    [snapshot, loading, error, location],
  );
}

/**
 * Selector hook returning the active non-stale outdoor PM2.5 value in µg/m³ when available.
 *
 * @returns Current PM2.5 in µg/m³ or null if unavailable/stale.
 * @complexity O(k) where k <= 6 regulated pollutants
 */
export function useCurrentPm25(): number | null {
  const { snapshot } = useAppState();
  return useMemo(() => {
    const pm25 = snapshot?.currentPollutants.find((item) => item.key === 'pm25');
    if (!pm25 || pm25.isStale === true || pm25.value === null) return null;
    return Number.isFinite(pm25.value) ? pm25.value : null;
  }, [snapshot]);
}

/**
 * Selector hook returning the active What-If simulator parameters.
 *
 * @returns Memoized simulator parameter slice.
 * @complexity O(1)
 */
export function useSimulatorState() {
  const { simBaseline, simTarget, simDistanceKm, simTripsPerWeek } = useAppState();
  return useMemo(
    () => ({ simBaseline, simTarget, simDistanceKm, simTripsPerWeek }),
    [simBaseline, simTarget, simDistanceKm, simTripsPerWeek],
  );
}
