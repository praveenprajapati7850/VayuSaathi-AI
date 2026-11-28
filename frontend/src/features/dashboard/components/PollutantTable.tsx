import { memo, useMemo } from 'react';
import type {
  CpcbAqiResult,
  PollutantConcentration,
  PollutantKey,
  PollutantSubIndex,
} from '@vayu/shared';
import { formatObservationBasisLabel, getCpcbStyle } from '../../../utils/aqiStyles';

interface PollutantTableProps {
  pollutants: readonly PollutantConcentration[];
  cpcb: CpcbAqiResult;
  onNavigateIndoor: () => void;
  onNavigateCommute: () => void;
}

/**
 * Tabular display of individual pollutant concentrations, observation bases, and CPCB sub-indices.
 * Indexes `cpcb.subIndices` in a `Map` for O(1) lookup per row.
 *
 * @param props - Regulated pollutant measurements, CPCB aggregate result, and deep-link callbacks.
 * @returns Semantic `<section>` with accessible data table.
 * @complexity O(k) where k is the number of pollutants
 */
export const PollutantTable = memo(function PollutantTable({
  pollutants,
  cpcb,
  onNavigateIndoor,
  onNavigateCommute,
}: PollutantTableProps) {
  const subIndexMap = useMemo(() => {
    const map = new Map<PollutantKey, PollutantSubIndex>();
    for (const entry of cpcb.subIndices) {
      map.set(entry.key, entry);
    }
    return map;
  }, [cpcb.subIndices]);

  return (
    <section
      aria-labelledby="pollutant-table-heading"
      className="min-w-0 rounded-xl border border-slate-200 bg-white p-6 xl:col-span-5"
    >
      <h2 id="pollutant-table-heading" className="text-base font-semibold text-slate-900">
        Pollutant Sub-Indices (CPCB Breakpoints)
      </h2>
      <p className="mt-0.5 text-xs text-slate-600">
        Overall index equals the highest individual pollutant sub-index. Observation basis
        is shown per pollutant.
      </p>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-medium text-slate-600">
              <th scope="col" className="py-2.5 pr-3">
                Pollutant
              </th>
              <th scope="col" className="py-2.5 pr-3 text-right">
                Conc.
              </th>
              <th scope="col" className="py-2.5 pr-3 text-right">
                Sub-Index
              </th>
              <th scope="col" className="py-2.5 text-right">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pollutants.map((pollutant) => {
              const sub = subIndexMap.get(pollutant.key);
              const style = getCpcbStyle(sub?.category ?? 'Insufficient Data');
              return (
                <tr key={pollutant.key} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-3">
                    <div className="font-medium text-slate-900">{pollutant.label}</div>
                    <div className="text-[11px] text-slate-600">
                      {formatObservationBasisLabel(
                        pollutant.observationBasis,
                        pollutant.cpcbRequiredAveragingPeriod,
                      )}
                    </div>
                  </td>
                  <td className="py-3 pr-3 text-right font-mono text-xs text-slate-800 tabular-nums">
                    {pollutant.value !== null ? pollutant.value : '—'}{' '}
                    <span className="text-slate-600">{pollutant.unit}</span>
                  </td>
                  <td className="py-3 pr-3 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {sub ? sub.subIndex : '—'}
                  </td>
                  <td
                    className={`py-3 text-right text-xs font-medium ${style.textClass}`}
                  >
                    {sub ? (
                      <>
                        <span aria-hidden="true">{style.symbol} </span>
                        {sub.category}
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={onNavigateIndoor}
          className="inline-flex min-h-11 items-center rounded-md px-1 text-xs font-medium text-teal-800 hover:text-teal-950 hover:underline"
        >
          Calculate Indoor CADR →
        </button>
        <span aria-hidden="true" className="text-slate-400">
          ·
        </span>
        <button
          type="button"
          onClick={onNavigateCommute}
          className="inline-flex min-h-11 items-center rounded-md px-1 text-xs font-medium text-teal-800 hover:text-teal-950 hover:underline"
        >
          Compare Commute Exposure →
        </button>
      </div>
    </section>
  );
});
