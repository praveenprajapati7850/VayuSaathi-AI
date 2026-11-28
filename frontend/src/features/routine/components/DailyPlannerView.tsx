import { useCallback, type FormEvent } from 'react';
import { SectionCard } from '../../../components/SectionCard';
import { useAppActions, useAppState } from '../../../context/AppContext';
import { useDailyRoutine } from '../hooks/useDailyRoutine';
import { PlannerProfileForm } from './PlannerProfileForm';
import { RoutinePlanOutput } from './RoutinePlanOutput';

/**
 * Daily Planner view pairing the household profile configuration form with the
 * forecast-grounded "Why This, Why Now?" schedule generator.
 *
 * @returns Two-column daily planner layout.
 * @complexity O(1)
 */
export function DailyPlannerView() {
  const { location, snapshot, profile } = useAppState();
  const { updateProfile, announceStatus } = useAppActions();

  const { result, loading, error, generate } = useDailyRoutine(
    location,
    profile,
    announceStatus,
  );

  const handleSubmit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      void generate();
    },
    [generate],
  );

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <PlannerProfileForm
        locationName={location.name}
        profile={profile}
        loading={loading}
        error={error}
        onUpdateProfile={updateProfile}
        onSubmit={handleSubmit}
      />

      <div className="space-y-6 lg:col-span-7" aria-busy={loading}>
        {!result ? (
          <SectionCard className="flex h-full flex-col justify-center p-8">
            <h2 className="text-lg font-semibold text-slate-900">
              Evidence-Backed Daily Routine &amp; &ldquo;Why This, Why Now?&rdquo;
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-700">
              Configure your household profile on the left and generate a
              forecast-grounded schedule for{' '}
              <span className="font-medium text-slate-900">{location.name}</span>
              {snapshot?.cpcb.aqi !== null && snapshot?.cpcb.aqi !== undefined
                ? ` (current CPCB AQI ${snapshot.cpcb.aqi} · ${snapshot.cpcb.category})`
                : ''}
              .
            </p>
            <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-6 sm:grid-cols-3">
              <div>
                <p className="text-xs font-semibold text-slate-900">1. Why This</p>
                <p className="mt-1 text-xs text-slate-600">
                  Cites the exact dominant pollutant and CPCB category affecting your
                  area.
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">2. Why Now</p>
                <p className="mt-1 text-xs text-slate-600">
                  Ranks contiguous forecast hours using sensitivity-adjusted thresholds —
                  never treats lower exposure as medical clearance.
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  3. Quantified Impact
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Reports modelled particulate differences and operational CO₂ deltas —
                  omitting exposure numbers when ambient PM2.5 is missing.
                </p>
              </div>
            </div>
          </SectionCard>
        ) : (
          <RoutinePlanOutput result={result} />
        )}
      </div>
    </div>
  );
}

export default DailyPlannerView;
