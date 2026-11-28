import { useAppContext } from '../../context/AppContext';
import { useAirAnalytics } from '../../hooks/useAirAnalytics';
import { useWhatIfComparison } from '../../hooks/useExposureComparison';
import { TRANSPORT_MODE_SPECS } from '../../lib/aqiCompute';
import type { TransportModeId } from '../../types/vayu';
import { SectionCard } from '../shared/SectionCard';

export function WhatIfSimulatorView() {
  const {
    snapshot,
    profile,
    simBaseline,
    setSimBaseline,
    simTarget,
    setSimTarget,
    simDistanceKm,
    setSimDistanceKm,
    simTripsPerWeek,
    setSimTripsPerWeek,
  } = useAppContext();

  const { ambientPm25 } = useAirAnalytics(snapshot, profile.sensitivityGroups, 2);

  const sim = useWhatIfComparison({
    distanceKm: simDistanceKm,
    tripsPerWeek: simTripsPerWeek,
    baselineMode: simBaseline,
    targetMode: simTarget,
    ambientPm25,
  });

  const modeKeys = Object.keys(TRANSPORT_MODE_SPECS) as TransportModeId[];
  const maxCo2 = Math.max(0.1, sim.baselineRow.co2Kg, sim.targetRow.co2Kg);
  const hasExposureComparison =
    sim.baselineRow.inhaledPm25Ug !== null && sim.targetRow.inhaledPm25Ug !== null;
  const maxPm = hasExposureComparison
    ? Math.max(
        1,
        sim.baselineRow.inhaledPm25Ug ?? 0,
        sim.targetRow.inhaledPm25Ug ?? 0,
      )
    : 1;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <SectionCard className="space-y-5 lg:col-span-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              What-If Lifestyle Shift Scenario
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Quantify operational CO₂ deltas, modelled particulate exposure trade-offs, and travel time impact when switching transport modes.
            </p>
          </div>

          <div>
            <label
              htmlFor="sim-baseline-mode"
              className="block text-xs font-medium text-slate-700"
            >
              Current (Baseline) Mode
            </label>
            <select
              id="sim-baseline-mode"
              value={simBaseline}
              onChange={(e) => setSimBaseline(e.target.value as TransportModeId)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
            >
              {modeKeys.map((id) => (
                <option key={id} value={id}>
                  {TRANSPORT_MODE_SPECS[id].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="sim-target-mode"
              className="block text-xs font-medium text-slate-700"
            >
              Alternative (Target) Mode
            </label>
            <select
              id="sim-target-mode"
              value={simTarget}
              onChange={(e) => setSimTarget(e.target.value as TransportModeId)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
            >
              {modeKeys.map((id) => (
                <option key={id} value={id}>
                  {TRANSPORT_MODE_SPECS[id].label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="sim-distance"
                className="block text-xs font-medium text-slate-700"
              >
                One-Way Distance (km)
              </label>
              <input
                id="sim-distance"
                type="number"
                min={0.5}
                max={120}
                step={0.5}
                value={simDistanceKm}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v > 0) setSimDistanceKm(v);
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
              />
            </div>

            <div>
              <label
                htmlFor="sim-trips"
                className="block text-xs font-medium text-slate-700"
              >
                One-Way Trips / Week
              </label>
              <input
                id="sim-trips"
                type="number"
                min={1}
                max={28}
                step={1}
                value={simTripsPerWeek}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v >= 1) setSimTripsPerWeek(Math.round(v));
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <p className="text-xs font-medium text-slate-600">Quick Scenarios</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSimBaseline('solo-petrol-car');
                  setSimTarget('metro-rail');
                  setSimTripsPerWeek(10);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-700 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700 whitespace-nowrap"
              >
                Solo Car → Metro (5 days)
              </button>
              <button
                type="button"
                onClick={() => {
                  setSimBaseline('solo-petrol-car');
                  setSimTarget('carpool-3');
                  setSimTripsPerWeek(10);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-700 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700 whitespace-nowrap"
              >
                Solo Car → Carpool (3 riders)
              </button>
            </div>
          </div>
        </SectionCard>

        <SectionCard className="space-y-6 lg:col-span-7">
          <div>
            <p className="text-xs text-slate-500">
              Deterministic Impact Comparison ·{' '}
              {snapshot?.location.name ?? 'Selected Location'} (
              {ambientPm25 !== null
                ? `${ambientPm25} µg/m³ PM2.5`
                : 'Ambient PM2.5 unavailable'}
              )
            </p>
            <h2 className="mt-1 text-lg font-semibold text-slate-900">
              {sim.baselineRow.label} → {sim.targetRow.label}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 border-y border-slate-200 py-5 sm:grid-cols-3">
            <div>
              <p className="text-xs text-slate-500">Annual Operational CO₂</p>
              <p
                className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                  sim.annualCo2SavedKg >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {sim.annualCo2SavedKg >= 0 ? '−' : '+'}
                {Math.abs(sim.annualCo2SavedKg)}{' '}
                <span className="text-xs font-normal text-slate-500">kg/yr</span>
              </p>
              <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                {sim.weeklyCo2SavedKg >= 0 ? '−' : '+'}
                {Math.abs(sim.weeklyCo2SavedKg)} kg/week ·{' '}
                {Math.abs(sim.monthlyCo2SavedKg)} kg/mo
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">Modelled PM2.5 Trade-Off</p>
              {sim.inhaledExposureChangePct !== null &&
              sim.weeklyInhaledPm25DeltaUg !== null ? (
                <>
                  <p
                    className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                      sim.inhaledExposureChangePct <= 0
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {sim.inhaledExposureChangePct > 0 ? '+' : ''}
                    {sim.inhaledExposureChangePct}%
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                    {sim.weeklyInhaledPm25DeltaUg >= 0
                      ? `${sim.weeklyInhaledPm25DeltaUg} µg/wk lower`
                      : `+${Math.abs(sim.weeklyInhaledPm25DeltaUg)} µg/wk higher`}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-1 font-mono text-2xl font-bold text-slate-400">—</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Ambient PM2.5 missing
                  </p>
                </>
              )}
            </div>

            <div>
              <p className="text-xs text-slate-500">Weekly Travel Time</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {sim.weeklyTimeDeltaMinutes > 0 ? '+' : ''}
                {sim.weeklyTimeDeltaMinutes}{' '}
                <span className="text-xs font-normal text-slate-500">min/wk</span>
              </p>
              <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                {sim.baselineRow.durationMinutes}m → {sim.targetRow.durationMinutes}m per trip
              </p>
            </div>
          </div>

          <div className="space-y-5">
            <div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>Per-Trip Operational CO₂</span>
                <span className="font-mono tabular-nums">
                  {sim.baselineRow.co2Kg.toFixed(2)} kg vs{' '}
                  {sim.targetRow.co2Kg.toFixed(2)} kg
                </span>
              </div>
              <div className="mt-2 space-y-2">
                <div className="flex items-center gap-3">
                  <span className="w-32 truncate text-xs text-slate-500">
                    {sim.baselineRow.label}
                  </span>
                  <div className="h-2.5 flex-1 rounded bg-slate-100" aria-hidden="true">
                    <div
                      className="h-2.5 rounded bg-slate-500"
                      style={{
                        width: `${Math.max(2, Math.round((sim.baselineRow.co2Kg / maxCo2) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="w-32 truncate text-xs font-medium text-slate-900">
                    {sim.targetRow.label}
                  </span>
                  <div className="h-2.5 flex-1 rounded bg-slate-100" aria-hidden="true">
                    <div
                      className="h-2.5 rounded bg-teal-700"
                      style={{
                        width: `${Math.max(2, Math.round((sim.targetRow.co2Kg / maxCo2) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {hasExposureComparison ? (
              <div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Per-Trip Modelled Inhaled PM2.5</span>
                  <span className="font-mono tabular-nums">
                    {sim.baselineRow.inhaledPm25Ug} µg vs{' '}
                    {sim.targetRow.inhaledPm25Ug} µg
                  </span>
                </div>
                <div className="mt-2 space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="w-32 truncate text-xs text-slate-500">
                      {sim.baselineRow.label}
                    </span>
                    <div className="h-2.5 flex-1 rounded bg-slate-100" aria-hidden="true">
                      <div
                        className="h-2.5 rounded bg-slate-500"
                        style={{
                          width: `${Math.max(2, Math.round(((sim.baselineRow.inhaledPm25Ug ?? 0) / maxPm) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="w-32 truncate text-xs font-medium text-slate-900">
                      {sim.targetRow.label}
                    </span>
                    <div className="h-2.5 flex-1 rounded bg-slate-100" aria-hidden="true">
                      <div
                        className="h-2.5 rounded bg-amber-600"
                        style={{
                          width: `${Math.max(2, Math.round(((sim.targetRow.inhaledPm25Ug ?? 0) / maxPm) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                {sim.exposureUnavailableReason}
              </p>
            )}
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-xs font-semibold text-slate-900">
              Disclosed Model Assumptions &amp; Accounting Boundaries
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-500">
              {sim.assumptions.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
