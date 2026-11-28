import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useAirAnalytics } from '../../hooks/useAirAnalytics';
import { useCommuteComparison } from '../../hooks/useExposureComparison';
import { CO2_ACCOUNTING_BOUNDARY } from '../../lib/aqiCompute';
import { SectionCard } from '../shared/SectionCard';

type CategoryFilter = 'All' | 'Zero Tailpipe' | 'Shared Transit' | 'Private Motor';

export function CommuteView() {
  const { snapshot, profile, compareInSimulator } = useAppContext();
  const { ambientPm25 } = useAirAnalytics(snapshot, profile.sensitivityGroups, 2);

  const [distanceKm, setDistanceKm] = useState<number>(profile.commuteDistanceKm);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');

  const { safeDistanceKm, rows } = useCommuteComparison(distanceKm, ambientPm25);

  const filteredRows =
    categoryFilter === 'All'
      ? rows
      : rows.filter((r) => r.category === categoryFilter);

  const soloCar = rows.find((r) => r.modeId === 'solo-petrol-car');

  return (
    <div className="space-y-6">
      <SectionCard>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <h2 className="text-base font-semibold text-slate-900">
              Sustainable Commute Comparison
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Compares operational CO₂ emissions separately from modelled microenvironment PM2.5 exposure using{' '}
              {snapshot?.location.name ?? 'current'} ambient PM2.5 (
              <span className="font-mono tabular-nums">
                {ambientPm25 !== null ? `${ambientPm25} µg/m³` : 'Unavailable'}
              </span>
              ). Mode multipliers are illustrative estimates, not live roadway sensor measurements.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label
                htmlFor="commute-distance-input"
                className="block text-xs font-medium text-slate-700"
              >
                One-Way Trip Distance (km)
              </label>
              <input
                id="commute-distance-input"
                type="number"
                min={0.5}
                max={120}
                step={0.5}
                value={distanceKm}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val > 0) setDistanceKm(val);
                }}
                className="mt-1.5 w-36 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
              />
            </div>

            <fieldset className="flex flex-wrap items-center gap-1 rounded-lg border-0 bg-slate-100 p-1">
              <legend className="sr-only">Filter transport categories</legend>
              {(
                ['All', 'Zero Tailpipe', 'Shared Transit', 'Private Motor'] as const
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={categoryFilter === cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 whitespace-nowrap ${
                    categoryFilter === cat
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </fieldset>
          </div>
        </div>
      </SectionCard>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                <th scope="col" className="px-5 py-3.5">Transport Mode</th>
                <th scope="col" className="px-4 py-3.5 text-right">Est. Time</th>
                <th scope="col" className="px-4 py-3.5 text-right">CO₂ / Trip</th>
                <th scope="col" className="px-4 py-3.5 text-right">CO₂ vs Solo Car</th>
                <th scope="col" className="px-4 py-3.5 text-right">Modelled Inhaled PM2.5</th>
                <th scope="col" className="px-5 py-3.5 text-right">What-If</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row) => {
                const co2SavedVsCar = soloCar
                  ? Math.round((soloCar.co2Kg - row.co2Kg) * 100) / 100
                  : 0;
                const exposureColor =
                  row.exposureLevel === 'Lower'
                    ? 'text-emerald-700'
                    : row.exposureLevel === 'Moderate'
                      ? 'text-amber-700'
                      : row.exposureLevel === 'Elevated'
                        ? 'text-rose-700'
                        : 'text-slate-500';

                return (
                  <tr key={row.modeId} className="hover:bg-slate-50/60">
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-900">{row.label}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {row.category} · {row.assumptionsNote}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {row.durationMinutes} min
                    </td>
                    <td className="px-4 py-4 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {row.co2Kg.toFixed(2)} kg
                    </td>
                    <td className="px-4 py-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      {row.modeId === 'solo-petrol-car' ? (
                        <span className="text-slate-400">Baseline</span>
                      ) : (
                        <span className="font-medium text-emerald-700">
                          −{co2SavedVsCar.toFixed(2)} kg
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right whitespace-nowrap">
                      <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {row.inhaledPm25Ug !== null ? `${row.inhaledPm25Ug} µg` : '—'}
                      </p>
                      <p className={`text-[11px] font-medium ${exposureColor}`}>
                        {row.exposureLevel === 'Unavailable'
                          ? 'Ambient PM2.5 missing'
                          : `${row.exposureLevel} (modelled)`}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => compareInSimulator(row.modeId, safeDistanceKm)}
                        aria-label={`Simulate switching to ${row.label}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 hover:underline focus-visible:outline-2 focus-visible:outline-teal-700"
                      >
                        Simulate
                        <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-200 bg-slate-50/50 px-5 py-3 text-[11px] text-slate-500">
          CO₂ Accounting Boundary: {CO2_ACCOUNTING_BOUNDARY}
        </div>
      </section>
    </div>
  );
}
