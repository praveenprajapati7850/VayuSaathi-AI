import { memo } from 'react';
import type { HourlyAirQualityPoint } from '@vayu/shared';
import { getCpcbStyle } from '../utils/aqiStyles';

interface ForecastDataTableProps {
  hourly: readonly HourlyAirQualityPoint[];
  selectedIndex: number;
  visible: boolean;
}

/**
 * Accessible tabular representation of the 24-hour forecast, always available to screen readers
 * and toggleable visually for low-vision and data-focused users.
 *
 * @param props - Hourly forecast array, selected row index, and visual visibility toggle.
 * @returns Styled table container (`sr-only` when visually collapsed).
 * @complexity O(n) where n is `hourly.length`
 */
export const ForecastDataTable = memo(function ForecastDataTable({
  hourly,
  selectedIndex,
  visible,
}: ForecastDataTableProps) {
  return (
    <div
      id="forecast-accessible-data-table"
      className={
        visible ? 'mt-4 overflow-x-auto rounded-lg border border-slate-200' : 'sr-only'
      }
    >
      <table className="w-full text-left text-xs">
        <caption
          className={
            visible
              ? 'border-b border-slate-200 bg-slate-50 px-3 py-2 text-left font-semibold text-slate-800'
              : 'sr-only'
          }
        >
          24-hour air quality forecast values
        </caption>
        <thead className="border-b border-slate-200 bg-slate-50 text-slate-700">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">
              Hour
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              PM2.5 (µg/m³)
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Indicative CPCB AQI
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Category
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Wind (km/h)
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {hourly.map((point, idx) => {
            const style = getCpcbStyle(point.category);
            const isSelected = idx === selectedIndex;
            return (
              <tr
                key={`tbl-${point.timeIso}`}
                className={isSelected ? 'bg-teal-50/70 font-medium' : 'bg-white'}
              >
                <td className="px-3 py-2 font-mono text-slate-900 tabular-nums">
                  {point.hourLabel}
                </td>
                <td className="px-3 py-2 font-mono text-slate-800 tabular-nums">
                  {point.pm25 ?? 'Unavailable'}
                </td>
                <td className="px-3 py-2 font-mono text-slate-900 tabular-nums">
                  {point.estimatedAqi ?? 'Unavailable'}
                </td>
                <td className={`px-3 py-2 ${style.textClass}`}>
                  <span aria-hidden="true" className="mr-1">
                    {style.symbol}
                  </span>
                  {point.category}
                </td>
                <td className="px-3 py-2 font-mono text-slate-700 tabular-nums">
                  {point.windSpeedKmh ?? 'Unavailable'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});
