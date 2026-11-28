import { useCallback, useState } from 'react';
import type { NavTabId, TransportModeId } from '@vayu/shared';

const DEFAULT_TRIPS_PER_WEEK = 10;

/** State and actions managing the What-If Commute Simulator controls. */
export interface SimulatorState {
  simBaseline: TransportModeId;
  simTarget: TransportModeId;
  simDistanceKm: number;
  simTripsPerWeek: number;
  setSimBaseline: (mode: TransportModeId) => void;
  setSimTarget: (mode: TransportModeId) => void;
  setSimDistanceKm: (km: number) => void;
  setSimTripsPerWeek: (trips: number) => void;
  compareInSimulator: (targetMode: TransportModeId, distKm: number) => void;
}

/**
 * Encapsulates What-If simulator parameters and the deep-link transition action.
 *
 * @param initialDistanceKm - Default commute distance seeded from the household profile.
 * @param onNavigateTab - Callback switching the active application tab.
 * @returns Simulator state fields and stable action handlers.
 * @complexity O(1)
 */
export function useSimulatorState(
  initialDistanceKm: number,
  onNavigateTab: (tab: NavTabId) => void,
): SimulatorState {
  const [simBaseline, setSimBaseline] = useState<TransportModeId>('solo-petrol-car');
  const [simTarget, setSimTarget] = useState<TransportModeId>('metro-rail');
  const [simDistanceKm, setSimDistanceKm] = useState<number>(initialDistanceKm);
  const [simTripsPerWeek, setSimTripsPerWeek] = useState<number>(DEFAULT_TRIPS_PER_WEEK);

  const compareInSimulator = useCallback(
    (targetMode: TransportModeId, distKm: number) => {
      setSimTarget(targetMode);
      setSimDistanceKm(distKm);
      onNavigateTab('simulator');
    },
    [onNavigateTab],
  );

  return {
    simBaseline,
    simTarget,
    simDistanceKm,
    simTripsPerWeek,
    setSimBaseline,
    setSimTarget,
    setSimDistanceKm,
    setSimTripsPerWeek,
    compareInSimulator,
  };
}
