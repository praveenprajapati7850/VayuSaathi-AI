import { memo } from 'react';
import type { HourlyAirQualityPoint } from '@vayu/shared';
import { ForecastChartSvg } from '../../../components/ForecastChartSvg';
import { getCpcbStyle } from '../../../utils/aqiStyles';

interface ForecastSectionCardProps {
  hourly: readonly HourlyAirQualityPoint[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
}

/**
 * Interactive 24-hour PM2.5 and Indicative CPCB AQI trajectory section with
 * SVG chart, toggleable accessible data table, and selected-hour meteorological readout.
 *
 * @param props - Hourly forecast array, selected hour index, and selection callback.
 * @returns Semantic forecast `<section>`.
 * @complexity O(n) where n is `hourly.length`
 */
export const ForecastSectionCard = memo(function ForecastSectionCard({
  hourly,
  selectedIndex,
  onSelectIndex,
}: ForecastSectionCardProps) {
  const clampedIndex = Math.min(selectedIndex, Math.max(0, hourly.length - 1));
  const inspectedHour: HourlyAirQualityPoint | undefined = hourly[clampedIndex];

  return (
    <section
      aria-labelledby="forecast-heading"
      className="min-w-0 rounded-xl border border-slate-200 bg-white p-6 xl:col-span-7"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 id="forecast-heading" className="text-base font-semibold text-slate-900">
            24-Hour PM2.5 &amp; Indicative CPCB AQI Trajectory
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Select any hour bar, use the stepper buttons, or open the data table to
            inspect predicted concentration and wind dispersion.
          </p>
        </div>
        {inspectedHour && (
          <div className="text-right font-mono text-xs text-slate-700 tabular-nums">
            <span className="font-semibold text-slate-900">
              {inspectedHour.hourLabel}
            </span>{' '}
            · PM2.5 {inspectedHour.pm25 ?? '—'} µg/m³ · AQI{' '}
            {inspectedHour.estimatedAqi ?? '—'} ({inspectedHour.category})
          </div>
        )}
      </div>

      <ForecastChartSvg
        hourly={hourly}
        selectedIndex={clampedIndex}
        onSelectIndex={onSelectIndex}
      />

      {inspectedHour && (
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-4">
          <div>
            <p className="text-xs text-slate-600">PM2.5</p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {inspectedHour.pm25 ?? '—'}{' '}
              <span className="text-xs font-normal text-slate-600">µg/m³</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-600">PM10</p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {inspectedHour.pm10 ?? '—'}{' '}
              <span className="text-xs font-normal text-slate-600">µg/m³</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-600">Wind Dispersion</p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {inspectedHour.windSpeedKmh ?? '—'}{' '}
              <span className="text-xs font-normal text-slate-600">km/h</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-600">CPCB Category</p>
            <p
              className={`mt-0.5 text-sm font-semibold ${getCpcbStyle(inspectedHour.category).textClass}`}
            >
              <span aria-hidden="true">
                {getCpcbStyle(inspectedHour.category).symbol}{' '}
              </span>
              {inspectedHour.category}
            </p>
          </div>
        </div>
      )}
    </section>
  );
});
