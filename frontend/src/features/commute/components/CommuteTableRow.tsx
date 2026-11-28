import { memo } from 'react';
import { ArrowRight } from 'lucide-react';
import type { CommuteComparisonRow, TransportModeId } from '@vayu/shared';

interface CommuteTableRowProps {
  row: CommuteComparisonRow;
  soloCarCo2Kg: number | null;
  safeDistanceKm: number;
  onSimulate: (modeId: TransportModeId, distanceKm: number) => void;
}

function getExposureTextColor(level: string): string {
  if (level === 'Lower') return 'text-emerald-800';
  if (level === 'Moderate') return 'text-amber-800';
  if (level === 'Elevated') return 'text-rose-800';
  return 'text-slate-600';
}

/**
 * Single memoized table row comparing operational CO₂ and modelled PM2.5 inhalation
 * for one urban transport mode against the solo petrol car baseline.
 *
 * @param props - Row metrics, solo car baseline CO₂, clamped distance, and simulate handler.
 * @returns Accessible `<tr>` element.
 * @complexity O(1)
 */
export const CommuteTableRow = memo(function CommuteTableRow({
  row,
  soloCarCo2Kg,
  safeDistanceKm,
  onSimulate,
}: CommuteTableRowProps) {
  const co2SavedVsCar =
    soloCarCo2Kg !== null ? Math.round((soloCarCo2Kg - row.co2Kg) * 100) / 100 : 0;
  const exposureColor = getExposureTextColor(row.exposureLevel);

  return (
    <tr className="hover:bg-slate-50/60">
      <td className="px-5 py-4">
        <p className="font-medium text-slate-900">{row.label}</p>
        <p className="mt-0.5 text-xs text-slate-600">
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
          <span className="text-slate-600">Baseline</span>
        ) : (
          <span className="font-medium text-emerald-800">
            −{co2SavedVsCar.toFixed(2)} kg
          </span>
        )}
      </td>
      <td className="px-4 py-4 text-right whitespace-nowrap">
        <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
          {row.inhaledPm25Ug !== null ? `${row.inhaledPm25Ug} µg` : '—'}
        </p>
        <p className={`text-xs font-medium ${exposureColor}`}>
          {row.exposureLevel === 'Unavailable'
            ? 'Ambient PM2.5 missing'
            : `${row.exposureLevel} (modelled)`}
        </p>
      </td>
      <td className="px-5 py-4 text-right whitespace-nowrap">
        <button
          type="button"
          onClick={() => onSimulate(row.modeId, safeDistanceKm)}
          aria-label={`Simulate switching to ${row.label}`}
          className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-medium text-teal-800 hover:text-teal-950 hover:underline"
        >
          Simulate
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      </td>
    </tr>
  );
});
