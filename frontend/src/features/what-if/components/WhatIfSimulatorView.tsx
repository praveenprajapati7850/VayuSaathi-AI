import { useAppActions, useAppState } from '../../../context/AppContext';
import { useWhatIfComparison } from '../../../hooks/useExposureComparison';
import { useAirAnalytics } from '../../dashboard/hooks/useAirAnalytics';
import { SimulatorControlsCard } from './SimulatorControlsCard';
import { SimulatorImpactCard } from './SimulatorImpactCard';

/**
 * Interactive What-If Lifestyle Shift Simulator comparing baseline and alternative
 * commute modes across operational CO₂, modelled PM2.5 exposure, and travel time.
 *
 * @returns Two-column simulator view JSX element.
 * @complexity O(1)
 */
export function WhatIfSimulatorView() {
  const { snapshot, profile, simBaseline, simTarget, simDistanceKm, simTripsPerWeek } =
    useAppState();
  const { setSimBaseline, setSimTarget, setSimDistanceKm, setSimTripsPerWeek } =
    useAppActions();

  const { ambientPm25 } = useAirAnalytics(snapshot, profile.sensitivityGroups, 2);

  const sim = useWhatIfComparison({
    distanceKm: simDistanceKm,
    tripsPerWeek: simTripsPerWeek,
    baselineMode: simBaseline,
    targetMode: simTarget,
    ambientPm25,
  });

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <SimulatorControlsCard
          simBaseline={simBaseline}
          simTarget={simTarget}
          simDistanceKm={simDistanceKm}
          simTripsPerWeek={simTripsPerWeek}
          onChangeBaseline={setSimBaseline}
          onChangeTarget={setSimTarget}
          onChangeDistanceKm={setSimDistanceKm}
          onChangeTripsPerWeek={setSimTripsPerWeek}
        />

        <SimulatorImpactCard
          locationName={snapshot?.location.name ?? 'Selected Location'}
          ambientPm25={ambientPm25}
          sim={sim}
        />
      </div>
    </div>
  );
}

export default WhatIfSimulatorView;
