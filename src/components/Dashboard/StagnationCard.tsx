import { memo } from 'react';
import { Gauge } from 'lucide-react';
import type {
  AtmosphericStagnationAssessment,
  StagnationRiskLevel,
} from '../../types/vayu';

interface StagnationCardProps {
  stagnation: AtmosphericStagnationAssessment;
}

const RISK_STYLES: Record<
  StagnationRiskLevel,
  { textClass: string; symbol: string }
> = {
  'Low Dispersion Risk': { textClass: 'text-emerald-700', symbol: '●' },
  'Moderate Stagnation': { textClass: 'text-amber-700', symbol: '▲' },
  'High Stagnation / Inversion Risk': { textClass: 'text-rose-700', symbol: '◆' },
  'Insufficient Data': { textClass: 'text-slate-600', symbol: '—' },
};

export const StagnationCard = memo(function StagnationCard({
  stagnation,
}: StagnationCardProps) {
  const style = RISK_STYLES[stagnation.riskLevel];

  return (
    <section
      aria-labelledby="stagnation-heading"
      className="rounded-xl border border-slate-200 bg-white p-6"
    >
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <div className="flex items-start gap-3">
          <Gauge
            aria-hidden="true"
            className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
          />
          <div className="space-y-1.5">
            <h2
              id="stagnation-heading"
              className="text-sm font-semibold text-slate-900"
            >
              Atmospheric Stagnation &amp; Surface Inversion Indicator
            </h2>
            <p className={`text-sm font-semibold ${style.textClass}`}>
              <span aria-hidden="true" className="mr-1.5">
                {style.symbol}
              </span>
              {stagnation.riskLevel}
              {stagnation.score !== null && (
                <span className="ml-2 font-mono text-xs font-normal text-slate-500 tabular-nums">
                  (Proxy index {stagnation.score}/100)
                </span>
              )}
            </p>
            <p className="max-w-3xl text-xs leading-relaxed text-slate-600">
              {stagnation.summary}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-3 sm:grid-cols-3 md:shrink-0 md:border-t-0 md:border-l md:pt-0 md:pl-5">
          <div>
            <p className="text-[11px] text-slate-500">10m Wind</p>
            <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900 tabular-nums">
              {stagnation.windSpeedKmh !== null
                ? `${stagnation.windSpeedKmh} km/h`
                : '—'}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Diurnal Swing</p>
            <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900 tabular-nums">
              {stagnation.diurnalTempSwingC !== null
                ? `${stagnation.diurnalTempSwingC} °C`
                : '—'}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Calm Hours (24h)</p>
            <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900 tabular-nums">
              {stagnation.lowWindHoursNext24h !== null
                ? `${stagnation.lowWindHoursNext24h}/24 h`
                : '—'}
            </p>
          </div>
        </div>
      </div>

      {stagnation.drivers.length > 0 && (
        <ul className="mt-4 list-disc space-y-1 border-t border-slate-100 pt-3 pl-5 text-xs text-slate-600">
          {stagnation.drivers.map((driver) => (
            <li key={driver}>{driver}</li>
          ))}
        </ul>
      )}

      <p className="mt-3 text-[11px] text-slate-500">
        {stagnation.methodologyNote}
      </p>
    </section>
  );
});
