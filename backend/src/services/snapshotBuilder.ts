import {
  computeCpcbAqi,
  type AirQualitySnapshot,
  type LocationPoint,
  type WeatherContext,
} from '@vayu/shared';
import { roundToOne } from '../providers/httpClient';
import type {
  OpenAqStationReading,
  OpenMeteoAirResponse,
  OpenMeteoWeatherResponse,
} from '../providers/types';
import { systemClock, type Clock } from '../utils/clock';
import { buildHourlyForecastSeries } from './hourlyForecastBuilder';
import {
  buildAllPollutantRecords,
  resolveSnapshotSource,
} from './pollutantRecordBuilder';

/** Parameters supplied to {@link assembleAirQualitySnapshot}. */
export interface AssembleSnapshotParams {
  readonly location: LocationPoint;
  readonly airParsed: OpenMeteoAirResponse;
  readonly weatherParsed: OpenMeteoWeatherResponse | null;
  readonly openAqStation: OpenAqStationReading | null;
  readonly fetchedAtIso?: string;
  readonly clock?: Clock;
}

/**
 * Pure snapshot assembly transforming validated Open-Meteo and optional OpenAQ payloads
 * into an explicit-provenance VayuSaathi {@link AirQualitySnapshot} using CPCB NAQI rules.
 *
 * @param params - Location, validated upstream payloads, optional station snapshot, and clock.
 * @returns Fully assembled {@link AirQualitySnapshot}.
 * @complexity Time: O(n) over hourly forecast points, Space: O(n).
 */
export function assembleAirQualitySnapshot(
  params: AssembleSnapshotParams,
): AirQualitySnapshot {
  const { location, airParsed, weatherParsed, openAqStation } = params;
  const clock = params.clock ?? systemClock;
  const measuredAt =
    airParsed.current?.time ?? airParsed.hourly.time[0] ?? clock.nowIso();

  const currentPrefix = measuredAt.slice(0, 13);
  const foundIdx = airParsed.hourly.time.findIndex((t) => t.startsWith(currentPrefix));
  const currentIdx = foundIdx >= 0 ? foundIdx : 0;

  const staleDataWarnings: string[] = [];
  const usableOpenAq =
    openAqStation !== null && !openAqStation.isStale ? openAqStation : null;
  if (openAqStation !== null && openAqStation.isStale) {
    staleDataWarnings.push(
      `Nearest OpenAQ station (${openAqStation.stationName}) last reported over 6 hours ago (${openAqStation.lastUpdatedIso ?? 'unknown time'}) and was excluded from current AQI calculation.`,
    );
  }

  const currentPollutants = buildAllPollutantRecords(
    airParsed,
    usableOpenAq,
    currentIdx,
    measuredAt,
  );
  const cpcb = computeCpcbAqi(currentPollutants, {
    enforceMinimumPollutantRule: true,
    ignoreStale: true,
  });
  const hourlyForecast = buildHourlyForecastSeries(airParsed, weatherParsed, currentIdx);
  const weather: WeatherContext = {
    temperatureC: roundToOne(weatherParsed?.current?.temperature_2m),
    humidityPct: roundToOne(weatherParsed?.current?.relative_humidity_2m),
    windSpeedKmh: roundToOne(weatherParsed?.current?.wind_speed_10m),
    apparentTempC: roundToOne(weatherParsed?.current?.apparent_temperature),
  };

  const { primarySource, sourceLabel } = resolveSnapshotSource(currentPollutants);
  const sourceLimitations: string[] = [
    'Open-Meteo global atmospheric forecasts use CAMS (~40–45 km grid resolution) and reflect regional air-mass concentrations rather than hyper-local curbside spikes.',
    'Indian CPCB NAQI officially requires verified ground-station averages (24h with ≥16 hourly readings for PM2.5/PM10/NO₂/SO₂; 8h with ≥6 hourly readings for CO/O₃). Modelled rolling averages and single snapshots are explicitly classified as indicative CPCB-breakpoint estimates.',
  ];
  if (usableOpenAq === null) {
    sourceLimitations.push(
      'No fresh OpenAQ v3 ground sensor reading was available for this location; pollutant concentrations reflect modelled regional estimates.',
    );
  }

  return {
    location: {
      ...location,
      timezone: airParsed.timezone ?? location.timezone ?? 'UTC',
    },
    fetchedAtIso: params.fetchedAtIso ?? clock.nowIso(),
    primarySource,
    sourceLabel,
    sourceLimitations,
    staleDataWarnings,
    stationDetails: openAqStation
      ? {
          provider: 'OpenAQ v3',
          stationName: openAqStation.stationName,
          distanceKm: openAqStation.distanceKm,
          lastUpdatedIso: openAqStation.lastUpdatedIso,
          isStale: openAqStation.isStale,
        }
      : null,
    currentPollutants,
    cpcb,
    weather,
    hourlyForecast,
    cacheStatus: 'miss',
  };
}
