import { useCallback, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { StatusBanner } from '../../../components/StatusBanner';
import { useAppActions, useAppState } from '../../../context/AppContext';
import { formatReadableTimestamp } from '../../../utils/aqiStyles';
import { useAirAnalytics } from '../hooks/useAirAnalytics';
import { AqiHeroCard } from './AqiHeroCard';
import { ForecastSectionCard } from './ForecastSectionCard';
import { PollutantTable } from './PollutantTable';
import { SourceTransparencyCard } from './SourceTransparencyCard';
import { StagnationCard } from './StagnationCard';

function DashboardSkeleton() {
  return (
    <output
      className="block space-y-6"
      aria-busy="true"
      aria-label="Loading air quality data"
    >
      <div className="h-52 animate-pulse rounded-xl border border-slate-200 bg-white" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-2" />
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    </output>
  );
}

function DashboardErrorState({
  error,
  onRetry,
  onSwitchCity,
}: {
  error: string;
  onRetry: () => void;
  onSwitchCity: () => void;
}) {
  return (
    <section className="rounded-xl border border-rose-200 bg-white p-8" role="alert">
      <h2 className="text-lg font-semibold text-slate-900">
        Unable to load air-quality forecast
      </h2>
      <p className="mt-2 max-w-2xl text-sm text-slate-700">{error}</p>
      <p className="mt-2 text-xs text-slate-600">
        VayuSaathi AI never substitutes fabricated live AQI values when upstream data
        providers are unreachable.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
        >
          <RefreshCw aria-hidden="true" className="h-4 w-4" />
          Retry Data Fetch
        </button>
        <button
          type="button"
          onClick={onSwitchCity}
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
        >
          Switch City
        </button>
      </div>
    </section>
  );
}

/**
 * Air Quality overview dashboard composing the CPCB AQI hero card, 24-hour trajectory chart,
 * pollutant sub-index table, atmospheric stagnation assessment, and provenance transparency strip.
 *
 * @returns Dashboard view JSX element.
 * @complexity O(n) where n is hourly forecast length
 */
export function DashboardView() {
  const { snapshot, loading, error, profile } = useAppState();
  const { refreshSnapshot, setLocationModalOpen, setActiveTab } = useAppActions();
  const [selectedHourIndex, setSelectedHourIndex] = useState<number>(0);

  const { windowAnalysis, stagnation, snapshotIsStale } = useAirAnalytics(
    snapshot,
    profile.sensitivityGroups,
    2,
  );

  const handleNavigateIndoor = useCallback(() => setActiveTab('indoor'), [setActiveTab]);
  const handleNavigateCommute = useCallback(
    () => setActiveTab('commute'),
    [setActiveTab],
  );
  const handleNavigatePlanner = useCallback(
    () => setActiveTab('planner'),
    [setActiveTab],
  );
  const handleRetry = useCallback(() => {
    void refreshSnapshot(true);
  }, [refreshSnapshot]);
  const handleOpenLocations = useCallback(
    () => setLocationModalOpen(true),
    [setLocationModalOpen],
  );

  if (loading && !snapshot) return <DashboardSkeleton />;
  if (error && !snapshot) {
    return (
      <DashboardErrorState
        error={error}
        onRetry={handleRetry}
        onSwitchCity={handleOpenLocations}
      />
    );
  }
  if (!snapshot) return null;

  return (
    <div className="space-y-8" aria-busy={loading}>
      {error && (
        <StatusBanner variant="warning" urgent>
          Refresh could not complete ({error}). Showing last validated snapshot from{' '}
          <span className="font-mono">
            {formatReadableTimestamp(snapshot.fetchedAtIso)}
          </span>
          .
        </StatusBanner>
      )}

      {(snapshotIsStale || snapshot.staleDataWarnings.length > 0) && (
        <StatusBanner variant="warning">
          {snapshotIsStale && (
            <p>
              This snapshot was fetched more than 20 minutes ago. Click Refresh to check
              for updated atmospheric data.
            </p>
          )}
          {snapshot.staleDataWarnings.map((warn) => (
            <p key={warn} className="mt-1 first:mt-0">
              {warn}
            </p>
          ))}
        </StatusBanner>
      )}

      <AqiHeroCard
        snapshot={snapshot}
        windowAnalysis={windowAnalysis}
        onNavigatePlanner={handleNavigatePlanner}
      />

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
        <ForecastSectionCard
          hourly={snapshot.hourlyForecast}
          selectedIndex={selectedHourIndex}
          onSelectIndex={setSelectedHourIndex}
        />

        <PollutantTable
          pollutants={snapshot.currentPollutants}
          cpcb={snapshot.cpcb}
          onNavigateIndoor={handleNavigateIndoor}
          onNavigateCommute={handleNavigateCommute}
        />
      </div>

      {stagnation && <StagnationCard stagnation={stagnation} />}

      <SourceTransparencyCard snapshot={snapshot} />
    </div>
  );
}

export default DashboardView;
