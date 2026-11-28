import { memo } from 'react';
import type { WhatIfScenarioResult } from '@vayu/shared';
import { SectionCard } from '../../../components/SectionCard';
import { ComparisonBarPair } from './ComparisonBarPair';

interface SimulatorImpactCardProps {
  locationName: string;
  ambientPm25: number | null;
  sim: WhatIfScenarioResult;
}

/**
 * Displays quantified annual/weekly operational CO₂ delta, modelled PM2.5 exposure trade-off,
 * weekly travel time delta, comparative horizontal bars, and accounting boundaries.
 *
 * @param props - Active location name, ambient PM2.5, and deterministic simulation result.
 * @returns Results `<SectionCard>`.
 * @complexity O(1)
 */
export const SimulatorImpactCard = memo(function SimulatorImpactCard({
  locationName,
  ambientPm25,
  sim,
}: SimulatorImpactCardProps) {
  const maxCo2 = Math.max(0.1, sim.baselineRow.co2Kg, sim.targetRow.co2Kg);
  const hasExposureComparison =
    sim.baselineRow.inhaledPm25Ug !== null && sim.targetRow.inhaledPm25Ug !== null;
  const maxPm = hasExposureComparison
    ? Math.max(1, sim.baselineRow.inhaledPm25Ug ?? 0, sim.targetRow.inhaledPm25Ug ?? 0)
    : 1;

  return (
    <SectionCard className="space-y-6 lg:col-span-7">
      <div>
        <p className="text-xs text-slate-600">
          Deterministic Impact Comparison · {locationName} (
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
          <p className="text-xs text-slate-600">Annual Operational CO₂</p>
          <p
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              sim.annualCo2SavedKg >= 0 ? 'text-emerald-800' : 'text-rose-800'
            }`}
          >
            {sim.annualCo2SavedKg >= 0 ? '−' : '+'}
            {Math.abs(sim.annualCo2SavedKg)}{' '}
            <span className="text-xs font-normal text-slate-600">kg/yr</span>
          </p>
          <p className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
            {sim.weeklyCo2SavedKg >= 0 ? '−' : '+'}
            {Math.abs(sim.weeklyCo2SavedKg)} kg/week · {Math.abs(sim.monthlyCo2SavedKg)}{' '}
            kg/mo
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-600">Modelled PM2.5 Trade-Off</p>
          {sim.inhaledExposureChangePct !== null &&
          sim.weeklyInhaledPm25DeltaUg !== null ? (
            <>
              <p
                className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                  sim.inhaledExposureChangePct <= 0
                    ? 'text-emerald-800'
                    : 'text-amber-800'
                }`}
              >
                {sim.inhaledExposureChangePct > 0 ? '+' : ''}
                {sim.inhaledExposureChangePct}%
              </p>
              <p className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
                {sim.weeklyInhaledPm25DeltaUg >= 0
                  ? `${sim.weeklyInhaledPm25DeltaUg} µg/wk lower`
                  : `+${Math.abs(sim.weeklyInhaledPm25DeltaUg)} µg/wk higher`}
              </p>
            </>
          ) : (
            <>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-600">—</p>
              <p className="mt-0.5 text-xs text-slate-600">Ambient PM2.5 missing</p>
            </>
          )}
        </div>

        <div>
          <p className="text-xs text-slate-600">Weekly Travel Time</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {sim.weeklyTimeDeltaMinutes > 0 ? '+' : ''}
            {sim.weeklyTimeDeltaMinutes}{' '}
            <span className="text-xs font-normal text-slate-600">min/wk</span>
          </p>
          <p className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
            {sim.baselineRow.durationMinutes}m → {sim.targetRow.durationMinutes}m per trip
          </p>
        </div>
      </div>

      <div className="space-y-5">
        <ComparisonBarPair
          title="Per-Trip Operational CO₂"
          summaryText={`${sim.baselineRow.co2Kg.toFixed(2)} kg vs ${sim.targetRow.co2Kg.toFixed(2)} kg`}
          baselineLabel={sim.baselineRow.label}
          baselinePct={(sim.baselineRow.co2Kg / maxCo2) * 100}
          targetLabel={sim.targetRow.label}
          targetPct={(sim.targetRow.co2Kg / maxCo2) * 100}
          targetFillHex="#0f766e"
        />

        {hasExposureComparison ? (
          <ComparisonBarPair
            title="Per-Trip Modelled Inhaled PM2.5"
            summaryText={`${sim.baselineRow.inhaledPm25Ug} µg vs ${sim.targetRow.inhaledPm25Ug} µg`}
            baselineLabel={sim.baselineRow.label}
            baselinePct={((sim.baselineRow.inhaledPm25Ug ?? 0) / maxPm) * 100}
            targetLabel={sim.targetRow.label}
            targetPct={((sim.targetRow.inhaledPm25Ug ?? 0) / maxPm) * 100}
            targetFillHex="#b45309"
          />
        ) : (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
            {sim.exposureUnavailableReason}
          </p>
        )}
      </div>

      <div className="border-t border-slate-100 pt-4">
        <h3 className="text-xs font-semibold text-slate-900">
          Disclosed Model Assumptions &amp; Accounting Boundaries
        </h3>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
          {sim.assumptions.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </div>
    </SectionCard>
  );
});
