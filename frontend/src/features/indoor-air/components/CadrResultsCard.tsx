import { memo } from 'react';
import type { CadrRecommendation } from '@vayu/shared';
import { SectionCard } from '../../../components/SectionCard';

interface CadrResultsCardProps {
  roomName: string;
  ambientPm25: number | null;
  cadrResult: CadrRecommendation;
}

/**
 * Displays deterministic room volume (m³), 4 ACH and 5 ACH CADR targets (m³/h),
 * modelled indoor PM2.5 steady-state scenario (never confused with a sensor reading),
 * and transparent engineering assumptions.
 *
 * @param props - Room label, ambient PM2.5 reference, and calculated `CadrRecommendation`.
 * @returns Results `<SectionCard>`.
 * @complexity O(1)
 */
export const CadrResultsCard = memo(function CadrResultsCard({
  roomName,
  ambientPm25,
  cadrResult,
}: CadrResultsCardProps) {
  const { sizing, concentrationScenario, scenarioUnavailableReason } = cadrResult;

  return (
    <SectionCard className="space-y-6 lg:col-span-7">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-xs text-slate-600">
            Deterministic CADR Sizing · Outdoor PM2.5 reference:{' '}
            <span className="font-mono tabular-nums">
              {ambientPm25 !== null ? `${ambientPm25} µg/m³` : 'Unavailable'}
            </span>
          </p>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">
            {roomName} — CADR Requirements
          </h2>
        </div>
        <span
          className={`text-xs font-semibold ${
            sizing.purifierAdequacy === 'Adequate'
              ? 'text-emerald-800'
              : sizing.purifierAdequacy === 'Undersized'
                ? 'text-amber-800'
                : 'text-slate-700'
          }`}
        >
          Current Purifier: {sizing.purifierAdequacy} ({sizing.currentAch} ACH)
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 border-y border-slate-200 py-5 sm:grid-cols-3">
        <div>
          <p className="text-xs text-slate-600">Room Volume</p>
          <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {sizing.volumeM3}{' '}
            <span className="text-xs font-normal text-slate-600">m³</span>
          </p>
          <p className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
            {sizing.areaSqFt} sq ft ({sizing.volumeFt3} ft³)
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-600">Baseline CADR (4 ACH)</p>
          <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {sizing.requiredCadrBaselineM3h}{' '}
            <span className="text-xs font-normal text-slate-600">m³/h</span>
          </p>
          <p className="mt-0.5 text-xs text-slate-600">Everyday sizing</p>
        </div>
        <div>
          <p className="text-xs text-slate-600">High-AQI CADR (5 ACH)</p>
          <p className="mt-1 font-mono text-xl font-bold text-teal-800 tabular-nums">
            {sizing.requiredCadrHighPollutionM3h}{' '}
            <span className="text-xs font-normal text-slate-600">m³/h</span>
          </p>
          <p className="mt-0.5 text-xs text-slate-600">Poor / Severe days</p>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-slate-900">
          Modelled Indoor PM2.5 Scenario (Not a Sensor Reading)
        </h3>
        {concentrationScenario ? (
          <div className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-slate-600">
                  Illustrative Scenario (Current Purifier)
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                  {concentrationScenario.estimatedIndoorPm25}{' '}
                  <span className="text-xs font-normal text-slate-600">µg/m³</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-600">
                  Illustrative Scenario (At 5 ACH Target)
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-emerald-800 tabular-nums">
                  {concentrationScenario.estimatedWithRecommendedPurifierPm25}{' '}
                  <span className="text-xs font-normal text-slate-600">µg/m³</span>
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-700">
              {concentrationScenario.disclaimer}
            </p>
          </div>
        ) : (
          <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
            {scenarioUnavailableReason}
          </p>
        )}
      </div>

      <div>
        <h3 className="text-sm font-semibold text-slate-900">
          Documented Model Assumptions
        </h3>
        <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700">
          {cadrResult.assumptions.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </SectionCard>
  );
});
