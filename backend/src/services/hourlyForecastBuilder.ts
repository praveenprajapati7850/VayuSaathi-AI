import {
  buildPollutantMeasurement,
  categoryFromCpcbAqi,
  computeCpcbAqi,
  TIME_CONSTANTS,
  type HourlyAirQualityPoint,
  type PollutantConcentration,
} from '@vayu/shared';
import { convertCoUgToMg, roundToOne } from '../providers/httpClient';
import type { OpenMeteoAirResponse, OpenMeteoWeatherResponse } from '../providers/types';

interface IndexedWeatherPoint {
  readonly temp: number | null;
  readonly humidity: number | null;
  readonly wind: number | null;
}

/**
 * Formats an ISO-8601 local timestamp into a concise 12-hour clock label (e.g. `9:00 AM`).
 *
 * @param isoString - Local ISO timestamp string from Open-Meteo.
 * @returns Human-readable 12-hour clock label.
 * @complexity Time: O(1), Space: O(1).
 */
export function formatHourLabel(isoString: string): string {
  const match = /T(\d{2}):(\d{2})/.exec(isoString);
  if (!match) return isoString;
  const hour24 = Number(match[1]);
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:00 ${suffix}`;
}

function buildWeatherIndex(
  weatherParsed: OpenMeteoWeatherResponse | null,
): Map<string, IndexedWeatherPoint> {
  const weatherByTime = new Map<string, IndexedWeatherPoint>();
  const hourly = weatherParsed?.hourly;
  if (!hourly) return weatherByTime;

  for (let i = 0; i < hourly.time.length; i++) {
    const timeKey = hourly.time[i];
    if (timeKey === undefined) continue;
    weatherByTime.set(timeKey, {
      temp: roundToOne(hourly.temperature_2m?.[i]),
      humidity: roundToOne(hourly.relative_humidity_2m?.[i]),
      wind: roundToOne(hourly.wind_speed_10m?.[i]),
    });
  }
  return weatherByTime;
}

/**
 * Projects 24 hours of Open-Meteo pollutant and surface weather arrays into timestamped
 * `HourlyAirQualityPoint` records using an O(1) `Map<timeIso, Weather>` lookup index.
 *
 * @param airParsed - Validated Open-Meteo CAMS air-quality payload.
 * @param weatherParsed - Optional validated Open-Meteo weather payload.
 * @param currentIdx - Starting index matching the current hour in `airParsed.hourly.time`.
 * @returns Array of up to 24 hourly forecast points.
 * @complexity Time: O(m + H) where m is weather points and H = 24 forecast hours, Space: O(m + H).
 */
export function buildHourlyForecastSeries(
  airParsed: OpenMeteoAirResponse,
  weatherParsed: OpenMeteoWeatherResponse | null,
  currentIdx: number,
): HourlyAirQualityPoint[] {
  const weatherByTime = buildWeatherIndex(weatherParsed);
  const hourlyForecast: HourlyAirQualityPoint[] = [];
  const sliceEnd = Math.min(
    airParsed.hourly.time.length,
    currentIdx + TIME_CONSTANTS.FORECAST_HORIZON_HOURS,
  );

  for (let i = currentIdx; i < sliceEnd; i++) {
    const timeIso = airParsed.hourly.time[i];
    if (timeIso === undefined) continue;

    const pm25 = roundToOne(airParsed.hourly.pm2_5?.[i]);
    const pm10 = roundToOne(airParsed.hourly.pm10?.[i]);
    const no2 = roundToOne(airParsed.hourly.nitrogen_dioxide?.[i]);
    const so2 = roundToOne(airParsed.hourly.sulphur_dioxide?.[i]);
    const o3 = roundToOne(airParsed.hourly.ozone?.[i]);
    const coUg = roundToOne(airParsed.hourly.carbon_monoxide?.[i]);
    const coMg = convertCoUgToMg(coUg);

    const hourlyPollutants: PollutantConcentration[] = [
      buildPollutantMeasurement('pm25', pm25, 'openmeteo-model', {
        observationBasis: 'hourly-model-point',
        meetsCoverageRule: false,
        measuredAt: timeIso,
      }),
      buildPollutantMeasurement('pm10', pm10, 'openmeteo-model', {
        observationBasis: 'hourly-model-point',
        meetsCoverageRule: false,
        measuredAt: timeIso,
      }),
      buildPollutantMeasurement('no2', no2, 'openmeteo-model', {
        observationBasis: 'hourly-model-point',
        meetsCoverageRule: false,
        measuredAt: timeIso,
      }),
      buildPollutantMeasurement('so2', so2, 'openmeteo-model', {
        observationBasis: 'hourly-model-point',
        meetsCoverageRule: false,
        measuredAt: timeIso,
      }),
      buildPollutantMeasurement('co', coMg, 'openmeteo-model', {
        observationBasis: 'hourly-model-point',
        meetsCoverageRule: false,
        measuredAt: timeIso,
      }),
      buildPollutantMeasurement('o3', o3, 'openmeteo-model', {
        observationBasis: 'hourly-model-point',
        meetsCoverageRule: false,
        measuredAt: timeIso,
      }),
    ];

    const hourCpcb = computeCpcbAqi(hourlyPollutants, {
      enforceMinimumPollutantRule: false,
    });
    const weatherMatch = weatherByTime.get(timeIso);

    hourlyForecast.push({
      timeIso,
      hourLabel: formatHourLabel(timeIso),
      pm25,
      pm10,
      no2,
      o3,
      so2,
      coUgM3: coUg,
      estimatedAqi: hourCpcb.aqi,
      dominantPollutant: hourCpcb.dominantPollutant,
      category:
        hourCpcb.aqi !== null ? categoryFromCpcbAqi(hourCpcb.aqi) : 'Insufficient Data',
      temperatureC: weatherMatch?.temp ?? null,
      humidityPct: weatherMatch?.humidity ?? null,
      windSpeedKmh: weatherMatch?.wind ?? null,
    });
  }

  return hourlyForecast;
}
