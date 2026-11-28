import { memo, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Table2 } from 'lucide-react';
import type { HourlyAirQualityPoint } from '@vayu/shared';
import { CPCB_VISUAL_STYLES, getCpcbStyle } from '../utils/aqiStyles';
import { ForecastDataTable } from './ForecastDataTable';

interface ForecastChartSvgProps {
  hourly: readonly HourlyAirQualityPoint[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
}

const CHART_WIDTH = 640;
const CHART_HEIGHT = 190;
const PAD_TOP = 12;
const PAD_BOTTOM = 6;
const MIN_PM25_SCALE = 60;
const MIN_BAR_HEIGHT_RATIO = 0.08;
const GRID_FRACTIONS = [0.25, 0.5, 0.75] as const;
interface ChartMetrics {
  maxPm25: number;
  peakPm25: number;
  plotHeight: number;
  slotWidth: number;
  barWidth: number;
  summaryText: string;
}

function computeChartMetrics(hourly: readonly HourlyAirQualityPoint[]): ChartMetrics {
  let peakPm25 = 0;
  for (const point of hourly) {
    const val = point.pm25 ?? 0;
    if (val > peakPm25) peakPm25 = val;
  }
  const maxPm25 = Math.max(MIN_PM25_SCALE, peakPm25);
  const plotHeight = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;
  const slotWidth = CHART_WIDTH / Math.max(1, hourly.length);
  const barWidth = Math.max(8, slotWidth - 6);
  const firstLabel = hourly[0]?.hourLabel ?? '';
  const lastLabel = hourly[hourly.length - 1]?.hourLabel ?? '';
  const summaryText = `24-hour PM2.5 forecast spanning ${firstLabel} to ${lastLabel}, peaking at ${peakPm25} micrograms per cubic meter.`;
  return { maxPm25, peakPm25, plotHeight, slotWidth, barWidth, summaryText };
}

/**
 * Accessible SVG 24-hour PM2.5 and Indicative CPCB AQI bar trajectory chart.
 * Provides SVG `<title>` and `<desc>`, 44x44px keyboard hour steppers, hour selector buttons,
 * color-blind-safe glyphs, and a toggleable visible accessible data `<table>`.
 *
 * @param props - Hourly forecast array, selected hour index, and selection handler.
 * @returns Interactive SVG chart paired with keyboard controls and tabular alternative.
 * @complexity O(n) where n is `hourly.length`
 */
export const ForecastChartSvg = memo(function ForecastChartSvg({
  hourly,
  selectedIndex,
  onSelectIndex,
}: ForecastChartSvgProps) {
  const [showDataTable, setShowDataTable] = useState(false);
  const metrics = useMemo(() => computeChartMetrics(hourly), [hourly]);

  if (hourly.length === 0) {
    return (
      <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
        No hourly forecast points were returned for this location.
      </div>
    );
  }

  return (
    <div className="mt-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={selectedIndex <= 0}
            onClick={() => onSelectIndex(Math.max(0, selectedIndex - 1))}
            aria-label="Inspect previous forecast hour"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ChevronLeft aria-hidden="true" className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={selectedIndex >= hourly.length - 1}
            onClick={() => onSelectIndex(Math.min(hourly.length - 1, selectedIndex + 1))}
            aria-label="Inspect next forecast hour"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          aria-expanded={showDataTable}
          aria-controls="forecast-accessible-data-table"
          onClick={() => setShowDataTable((prev) => !prev)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
        >
          <Table2 aria-hidden="true" className="h-4 w-4" />
          {showDataTable ? 'Hide Data Table' : 'Show Data Table'}
        </button>
      </div>

      <svg
        role="img"
        aria-labelledby="forecast-svg-title forecast-svg-desc"
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        className="h-48 w-full border-b border-slate-200"
        preserveAspectRatio="none"
      >
        <title id="forecast-svg-title">
          24-Hour PM2.5 and Indicative CPCB AQI Trajectory
        </title>
        <desc id="forecast-svg-desc">{metrics.summaryText}</desc>

        {GRID_FRACTIONS.map((fraction) => (
          <line
            key={fraction}
            x1={0}
            y1={PAD_TOP + metrics.plotHeight * fraction}
            x2={CHART_WIDTH}
            y2={PAD_TOP + metrics.plotHeight * fraction}
            stroke="#e2e8f0"
            strokeWidth={1}
          />
        ))}

        {hourly.map((point, idx) => {
          const heightRatio = Math.max(
            MIN_BAR_HEIGHT_RATIO,
            (point.pm25 ?? 0) / metrics.maxPm25,
          );
          const barHeight = Math.round(heightRatio * metrics.plotHeight);
          const x = Math.round(
            idx * metrics.slotWidth + (metrics.slotWidth - metrics.barWidth) / 2,
          );
          const y = CHART_HEIGHT - PAD_BOTTOM - barHeight;
          const isSelected = idx === selectedIndex;
          return (
            <rect
              key={point.timeIso}
              x={x}
              y={y}
              width={metrics.barWidth}
              height={barHeight}
              rx={3}
              fill={CPCB_VISUAL_STYLES[point.category].barHex}
              opacity={isSelected ? 1 : 0.82}
              stroke={isSelected ? '#0f172a' : 'none'}
              strokeWidth={isSelected ? 2 : 0}
              className="cursor-pointer transition-opacity hover:opacity-100"
              onClick={() => onSelectIndex(idx)}
            />
          );
        })}
      </svg>

      <fieldset className="mt-1 flex min-w-0 items-center gap-0.5 border-0 p-0 sm:gap-1">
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
              className="flex min-h-11 flex-1 items-center justify-center rounded-sm py-3 transition-colors"
            >
              <span
                aria-hidden="true"
                className={`block h-2.5 w-full rounded-sm ${
                  isSelected ? 'bg-slate-900' : 'bg-slate-300 hover:bg-slate-500'
                }`}
              />
            </button>
          );
        })}
      </fieldset>

      <div className="flex justify-between font-mono text-xs text-slate-600 tabular-nums">
        <span>{hourly[0]?.hourLabel ?? ''}</span>
        <span>{hourly[Math.floor(hourly.length / 3)]?.hourLabel ?? ''}</span>
        <span>{hourly[Math.floor((hourly.length * 2) / 3)]?.hourLabel ?? ''}</span>
        <span>{hourly[hourly.length - 1]?.hourLabel ?? ''}</span>
      </div>

      <ForecastDataTable
        hourly={hourly}
        selectedIndex={selectedIndex}
        visible={showDataTable}
      />
    </div>
  );
});
