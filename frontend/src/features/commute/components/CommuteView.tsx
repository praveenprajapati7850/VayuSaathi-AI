import { useMemo, useState } from 'react';
import { CO2_ACCOUNTING_BOUNDARY } from '@vayu/shared';
import { SectionCard } from '../../../components/SectionCard';
import { useAppActions, useAppState } from '../../../context/AppContext';
import { useCommuteComparison } from '../../../hooks/useExposureComparison';
import { useAirAnalytics } from '../../dashboard/hooks/useAirAnalytics';
import { CommuteTableRow } from './CommuteTableRow';

type CategoryFilter = 'All' | 'Zero Tailpipe' | 'Shared Transit' | 'Private Motor';

const CATEGORY_FILTERS: readonly CategoryFilter[] = Object.freeze([
  'All',
  'Zero Tailpipe',
  'Shared Transit',
  'Private Motor',
]);

/**
 * Sustainable Commute Comparison view contrasting operational CO₂ emissions against
 * modelled microenvironment PM2.5 inhalation across nine urban transport modes.
 *
 * @returns Commute comparison view JSX element.
 * @complexity O(m) where m = 9 modes
 */
export function CommuteView() {
  const { snapshot, profile } = useAppState();
  const { compareInSimulator } = useAppActions();
  const { ambientPm25 } = useAirAnalytics(snapshot, profile.sensitivityGroups, 2);

  const [distanceKm, setDistanceKm] = useState<number>(profile.commuteDistanceKm);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');

  const { safeDistanceKm, rows } = useCommuteComparison(distanceKm, ambientPm25);

  const filteredRows = useMemo(
    () =>
      categoryFilter === 'All' ? rows : rows.filter((r) => r.category === categoryFilter),
    [categoryFilter, rows],
  );

  const soloCar = useMemo(() => rows.find((r) => r.modeId === 'solo-petrol-car'), [rows]);

  return (
    <div className="space-y-6">
      <SectionCard>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <h2 className="text-base font-semibold text-slate-900">
              Sustainable Commute Comparison
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Compares operational CO₂ emissions separately from modelled microenvironment
              PM2.5 exposure using {snapshot?.location.name ?? 'current'} ambient PM2.5 (
              <span className="font-mono tabular-nums">
                {ambientPm25 !== null ? `${ambientPm25} µg/m³` : 'Unavailable'}
              </span>
              ). Mode multipliers are illustrative estimates, not live roadway sensor
              measurements.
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
                inputMode="decimal"
                min={0.5}
                max={120}
                step={0.5}
                value={distanceKm}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val > 0) setDistanceKm(val);
                }}
                className="mt-1.5 min-h-11 w-36 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700"
              />
            </div>

            <fieldset className="flex flex-wrap items-center gap-1 rounded-lg border-0 bg-slate-100 p-1">
              <legend className="sr-only">Filter transport categories</legend>
              {CATEGORY_FILTERS.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={categoryFilter === cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-11 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    categoryFilter === cat
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-700 hover:text-slate-900'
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
                <th scope="col" className="px-5 py-3.5">
                  Transport Mode
                </th>
                <th scope="col" className="px-4 py-3.5 text-right">
                  Est. Time
                </th>
                <th scope="col" className="px-4 py-3.5 text-right">
                  CO₂ / Trip
                </th>
                <th scope="col" className="px-4 py-3.5 text-right">
                  CO₂ vs Solo Car
                </th>
                <th scope="col" className="px-4 py-3.5 text-right">
                  Modelled Inhaled PM2.5
                </th>
                <th scope="col" className="px-5 py-3.5 text-right">
                  What-If
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row) => (
                <CommuteTableRow
                  key={row.modeId}
                  row={row}
                  soloCarCo2Kg={soloCar?.co2Kg ?? null}
                  safeDistanceKm={safeDistanceKm}
                  onSimulate={compareInSimulator}
                />
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-200 bg-slate-50/50 px-5 py-3 text-xs text-slate-600">
          CO₂ Accounting Boundary: {CO2_ACCOUNTING_BOUNDARY}
        </div>
      </section>
    </div>
  );
}

export default CommuteView;
