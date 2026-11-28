import { memo } from 'react';
import type { HourlyAirQualityPoint } from '../../types/vayu';
import { getCpcbStyle } from '../../utils/aqiStyles';

interface ForecastChartSvgProps {
  hourly: HourlyAirQualityPoint[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
}

const CATEGORY_HEX: Record<HourlyAirQualityPoint['category'], string> = {
  Good: '#059669',
  Satisfactory: '#0d9488',
  Moderate: '#f59e0b',
  Poor: '#ea580c',
  'Very Poor': '#e11d48',
  Severe: '#b91c1c',
  'Insufficient Data': '#94a3b8',
};

/**
 * Accessible SVG 24-hour PM2.5 & Indicative CPCB AQI bar trajectory chart.
 * Includes SVG <title>/<desc>, screen-reader text summary table, and keyboard-focusable hour bars.
 */
export const ForecastChartSvg = memo(function ForecastChartSvg({
  hourly,
  selectedIndex,
  onSelectIndex,
}: ForecastChartSvgProps) {
  if (hourly.length === 0) {
    return (
      <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
        No hourly forecast points were returned for this location.
      </div>
    );
  }

  const maxPm25 = Math.max(60, ...hourly.map((h) => h.pm25 ?? 0));
  const chartWidth = 640;
  const chartHeight = 190;
  const padTop = 12;
  const padBottom = 6;
  const plotHeight = chartHeight - padTop - padBottom;
  const slotWidth = chartWidth / hourly.length;
  const barWidth = Math.max(8, slotWidth - 6);

  const summaryText = `24-hour PM2.5 forecast spanning ${hourly[0]?.hourLabel ?? ''} to ${hourly[hourly.length - 1]?.hourLabel ?? ''}, peaking at ${Math.max(...hourly.map((h) => h.pm25 ?? 0))} micrograms per cubic meter.`;

  return (
    <div className="mt-5">
      {/* Meaningful SVG chart with explicit screen-reader title & description */}
      <svg
        role="img"
        aria-labelledby="forecast-svg-title forecast-svg-desc"
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        className="h-48 w-full border-b border-slate-200"
        preserveAspectRatio="none"
      >
        <title id="forecast-svg-title">
          24-Hour PM2.5 and Indicative CPCB AQI Trajectory
        </title>
        <desc id="forecast-svg-desc">{summaryText}</desc>

        {/* Horizontal subtle reference lines */}
        <line
          x1={0}
          y1={padTop + plotHeight * 0.25}
          x2={chartWidth}
          y2={padTop + plotHeight * 0.25}
          stroke="#f1f5f9"
          strokeWidth={1}
        />
        <line
          x1={0}
          y1={padTop + plotHeight * 0.5}
          x2={chartWidth}
          y2={padTop + plotHeight * 0.5}
          stroke="#f1f5f9"
          strokeWidth={1}
        />
        <line
          x1={0}
          y1={padTop + plotHeight * 0.75}
          x2={chartWidth}
          y2={padTop + plotHeight * 0.75}
          stroke="#f1f5f9"
          strokeWidth={1}
        />

        {hourly.map((point, idx) => {
          const pm = point.pm25 ?? 0;
          const heightRatio = Math.max(0.08, pm / maxPm25);
          const barHeight = Math.round(heightRatio * plotHeight);
          const x = Math.round(idx * slotWidth + (slotWidth - barWidth) / 2);
          const y = chartHeight - padBottom - barHeight;
          const isSelected = idx === selectedIndex;

          return (
            <rect
              key={point.timeIso}
              x={x}
              y={y}
              width={barWidth}
              height={barHeight}
              rx={3}
              fill={CATEGORY_HEX[point.category]}
              opacity={isSelected ? 1 : 0.78}
              stroke={isSelected ? '#0f172a' : 'none'}
              strokeWidth={isSelected ? 2 : 0}
              className="cursor-pointer transition-opacity hover:opacity-100"
              onClick={() => onSelectIndex(idx)}
            />
          );
        })}
      </svg>

      {/* Keyboard-accessible hour inspection buttons aligned under the SVG */}
      <fieldset className="mt-2 flex min-w-0 items-center gap-0.5 border-0 p-0 sm:gap-1">
        <legend className="sr-only">Inspect forecast hour</legend>
        {hourly.map((point, idx) => {
          const isSelected = idx === selectedIndex;
          const style = getCpcbStyle(point.category);
          return (
            <button
              key={point.timeIso}
              type="button"
              onClick={() => onSelectIndex(idx)}
              aria-pressed={isSelected}
              aria-label={`${point.hourLabel}: PM2.5 ${point.pm25 ?? 'unknown'} µg/m³, AQI ${point.estimatedAqi ?? 'unknown'} (${style.symbol} ${point.category})`}
              className={`h-2.5 flex-1 rounded-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700 ${
                isSelected
                  ? 'bg-slate-900'
                  : 'bg-slate-200 hover:bg-slate-400'
              }`}
            />
          );
        })}
      </fieldset>

      <div className="mt-2 flex justify-between font-mono text-[11px] text-slate-500 tabular-nums">
        <span>{hourly[0]?.hourLabel ?? ''}</span>
        <span>{hourly[Math.floor(hourly.length / 3)]?.hourLabel ?? ''}</span>
        <span>{hourly[Math.floor((hourly.length * 2) / 3)]?.hourLabel ?? ''}</span>
        <span>{hourly[hourly.length - 1]?.hourLabel ?? ''}</span>
      </div>

      {/* Screen-reader text alternative table for assistive technologies */}
      <div className="sr-only">
        <table>
          <caption>24-hour air quality forecast values</caption>
          <thead>
            <tr>
              <th>Hour</th>
              <th>PM2.5 (µg/m³)</th>
              <th>Indicative CPCB AQI</th>
              <th>Category</th>
            </tr>
          </thead>
          <tbody>
            {hourly.map((point) => (
              <tr key={`sr-${point.timeIso}`}>
                <td>{point.hourLabel}</td>
                <td>{point.pm25 ?? 'Unavailable'}</td>
                <td>{point.estimatedAqi ?? 'Unavailable'}</td>
                <td>{point.category}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});
