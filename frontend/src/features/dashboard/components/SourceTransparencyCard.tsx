import { memo } from 'react';
import { Wind } from 'lucide-react';
import type { AirQualitySnapshot } from '@vayu/shared';
import { formatSourceShortLabel } from '../../../utils/aqiStyles';

interface SourceTransparencyCardProps {
  snapshot: AirQualitySnapshot;
}

/**
 * Displays explicit CPCB classification basis, upstream provider provenance,
 * nearest station details, cache status, and methodology limitations.
 *
 * @param props - Live air-quality snapshot.
 * @returns Semantic transparency `<section>`.
 * @complexity O(1)
 */
export const SourceTransparencyCard = memo(function SourceTransparencyCard({
  snapshot,
}: SourceTransparencyCardProps) {
  return (
    <section
      aria-labelledby="provenance-heading"
      className="rounded-xl border border-slate-200 bg-white p-6"
    >
      <div className="flex items-start gap-3">
        <Wind aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
        <div className="space-y-2">
          <h2 id="provenance-heading" className="text-sm font-semibold text-slate-900">
            Data Source &amp; Methodology Transparency
          </h2>
          <p className="text-xs text-slate-700">
            Classification:{' '}
            <span className="font-medium text-slate-900">
              {snapshot.cpcb.classificationLabel}
            </span>{' '}
            · Primary source:{' '}
            <span className="font-medium text-slate-900">
              {formatSourceShortLabel(snapshot.primarySource)}
            </span>
            {snapshot.stationDetails && (
              <>
                {' '}
                · Nearest station: {snapshot.stationDetails.stationName}
                {snapshot.stationDetails.distanceKm !== null
                  ? ` (${snapshot.stationDetails.distanceKm} km away)`
                  : ''}
                {snapshot.stationDetails.isStale ? ' (stale — excluded)' : ''}
              </>
            )}{' '}
            · Cache status:{' '}
            {snapshot.cacheStatus === 'hit'
              ? 'Served from TTL cache'
              : 'Fresh upstream fetch'}
          </p>
          <p className="text-xs text-slate-700">{snapshot.cpcb.methodologyNote}</p>
          <ul className="list-disc space-y-1 pl-4 text-xs text-slate-600">
            {snapshot.sourceLimitations.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
});
