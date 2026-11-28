import { memo } from 'react';
import { ArrowRight } from 'lucide-react';
import type { ActivityWindowAnalysis, AirQualitySnapshot } from '@vayu/shared';
import { formatReadableTimestamp, getCpcbStyle } from '../../../utils/aqiStyles';

interface AqiHeroCardProps {
  snapshot: AirQualitySnapshot;
  windowAnalysis: ActivityWindowAnalysis | null;
  onNavigatePlanner: () => void;
}

/**
 * Primary Dashboard summary card displaying CPCB AQI index, category glyph and range,
 * surface meteorology, personalized routine CTA, and 24-hour activity window guidance.
 *
 * @param props - Live air-quality snapshot, derived window analysis, and planner navigation handler.
 * @returns Semantic summary `<section>`.
 * @complexity O(1)
 */
export const AqiHeroCard = memo(function AqiHeroCard({
  snapshot,
  windowAnalysis,
  onNavigatePlanner,
}: AqiHeroCardProps) {
  const cpcbStyle = getCpcbStyle(snapshot.cpcb.category);

  return (
    <section
      aria-label="CPCB air quality summary"
      className="rounded-xl border border-slate-200 bg-white p-6 lg:p-8"
    >
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
            <span className="font-medium text-slate-800">
              {snapshot.cpcb.classificationLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span>{snapshot.sourceLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Updated {formatReadableTimestamp(snapshot.fetchedAtIso)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {snapshot.location.lat.toFixed(2)}°N, {snapshot.location.lon.toFixed(2)}°E
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-baseline gap-4">
            <div className="font-mono text-5xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-6xl">
              {snapshot.cpcb.aqi !== null ? snapshot.cpcb.aqi : '—'}
            </div>
            <div>
              <p className={`text-lg font-semibold ${cpcbStyle.textClass}`}>
                <span aria-hidden="true" className="mr-1.5">
                  {cpcbStyle.symbol}
                </span>
                {snapshot.cpcb.category}
                <span className="ml-2 font-mono text-xs font-normal text-slate-600">
                  CPCB Breakpoints ({cpcbStyle.rangeLabel})
                </span>
              </p>
              <p className="mt-1 text-sm text-slate-700">
                {snapshot.cpcb.dominantLabel
                  ? `Dominant pollutant: ${snapshot.cpcb.dominantLabel} · ${snapshot.cpcb.availableCount}/6 pollutants evaluated`
                  : snapshot.cpcb.methodologyNote}
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-700">
            {snapshot.cpcb.healthAdvisory}
          </p>
          {snapshot.cpcb.severeScaleNote && (
            <p className="mt-2 text-xs text-red-900">{snapshot.cpcb.severeScaleNote}</p>
          )}
        </div>

        <div className="flex flex-col justify-between gap-5 border-t border-slate-200 pt-5 lg:w-72 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
          <div className="grid grid-cols-3 gap-3 lg:grid-cols-1 lg:gap-2.5">
            <div className="flex flex-col gap-0.5 lg:flex-row lg:items-baseline lg:justify-between">
              <span className="text-xs text-slate-600">Temperature</span>
              <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                {snapshot.weather.temperatureC !== null
                  ? `${snapshot.weather.temperatureC} °C`
                  : '—'}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 lg:flex-row lg:items-baseline lg:justify-between">
              <span className="text-xs text-slate-600">Humidity</span>
              <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                {snapshot.weather.humidityPct !== null
                  ? `${snapshot.weather.humidityPct}%`
                  : '—'}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 lg:flex-row lg:items-baseline lg:justify-between">
              <span className="text-xs text-slate-600">Wind Speed</span>
              <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                {snapshot.weather.windSpeedKmh !== null
                  ? `${snapshot.weather.windSpeedKmh} km/h`
                  : '—'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onNavigatePlanner}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
          >
            Build Personalized Routine
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      </div>

      {windowAnalysis && (
        <div className="mt-6 border-t border-slate-200 pt-5">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="max-w-3xl space-y-1">
              <p className="text-xs font-medium text-slate-600">
                Forecast-Driven Activity Window (Next 24 Hours · Threshold AQI ≤{' '}
                {windowAnalysis.appliedAqiThreshold})
              </p>
              <p className="text-sm text-slate-800">{windowAnalysis.summaryReason}</p>
              {windowAnalysis.pollutantConflictNote && (
                <p className="text-xs text-amber-800">
                  {windowAnalysis.pollutantConflictNote}
                </p>
              )}
              <p className="text-xs text-slate-600">
                {windowAnalysis.medicalSafetyDisclaimer}
              </p>
            </div>
            {windowAnalysis.bestWindow && (
              <div className="shrink-0 text-left md:text-right">
                <p className="text-xs text-slate-600">
                  {windowAnalysis.hasLowerExposureOutdoorWindow
                    ? 'Lower-Exposure 2h Block'
                    : 'Outdoor Guidance'}
                </p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {windowAnalysis.hasLowerExposureOutdoorWindow
                    ? `${windowAnalysis.bestWindow.startLabel} – ${windowAnalysis.bestWindow.endLabel} (AQI ${windowAnalysis.bestWindow.avgAqi})`
                    : `Elevated (All > AQI ${windowAnalysis.appliedAqiThreshold})`}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
});
