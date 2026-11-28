import {
  buildPollutantMeasurement,
  categoryFromCpcbAqi,
  computeAveragedConcentration,
  computeCpcbAqi,
} from '../../../src/lib/aqiCompute';
import type {
  AirQualitySnapshot,
  HourlyAirQualityPoint,
  LocationPoint,
  PollutantConcentration,
  PollutantKey,
  WeatherContext,
} from '../../../src/types/vayu';
import {
  convertCoUgToMg,
  roundToOne,
  type OpenAqStationReading,
  type OpenMeteoAirResponse,
  type OpenMeteoWeatherResponse,
} from './providers';

export function formatHourLabel(isoString: string): string {
  const match = /T(\d{2}):(\d{2})/.exec(isoString);
  if (!match) return isoString;
  const hour24 = Number(match[1]);
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:00 ${suffix}`;
}

/**
 * Pure snapshot assembly transforming validated Open-Meteo and optional OpenAQ responses
 * into an explicit-provenance VayuSaathi AirQualitySnapshot using CPCB NAQI methodology.
 */
export function assembleAirQualitySnapshot(params: {
  location: LocationPoint;
  airParsed: OpenMeteoAirResponse;
  weatherParsed: OpenMeteoWeatherResponse | null;
  openAqStation: OpenAqStationReading | null;
  fetchedAtIso?: string;
}): AirQualitySnapshot {
  const { location, airParsed, weatherParsed, openAqStation } = params;
  const cur = airParsed.current;
  const measuredAt = cur?.time ?? airParsed.hourly.time[0] ?? new Date().toISOString();

  const currentPrefix = measuredAt.slice(0, 13);
  let currentIdx = airParsed.hourly.time.findIndex((t) => t.startsWith(currentPrefix));
  if (currentIdx < 0) currentIdx = 0;

  const staleDataWarnings: string[] = [];
  const usableOpenAq = openAqStation && !openAqStation.isStale ? openAqStation : null;
  if (openAqStation && openAqStation.isStale) {
    staleDataWarnings.push(
      `Nearest OpenAQ station (${openAqStation.stationName}) last reported over 6 hours ago (${openAqStation.lastUpdatedIso ?? 'unknown time'}) and was excluded from current AQI calculation.`,
    );
  }

  const buildModelOrStationPollutant = (
    key: PollutantKey,
    stationVal: number | null | undefined,
    hourlySeries: Array<number | null> | undefined,
    fallbackCurrentVal: number | null,
    transformFn: (v: number | null | undefined) => number | null = roundToOne,
  ): PollutantConcentration => {
    if (usableOpenAq && stationVal !== null && stationVal !== undefined) {
      return buildPollutantMeasurement(key, stationVal, 'openaq-station', {
        observationBasis: 'instantaneous-snapshot',
        observationCount: 1,
        meetsCoverageRule: false,
        isStale: false,
        stationName: usableOpenAq.stationName,
        measuredAt: usableOpenAq.lastUpdatedIso ?? measuredAt,
      });
    }

    const historySlice = (hourlySeries ?? [])
      .slice(0, currentIdx + 1)
      .map((v) => transformFn(v));
    const rolling = computeAveragedConcentration(key, historySlice);

    if (rolling.meetsCoverageRule && rolling.average !== null) {
      return buildPollutantMeasurement(key, rolling.average, 'openmeteo-model', {
        observationBasis: 'rolling-model-average',
        observationCount: rolling.validCount,
        meetsCoverageRule: true,
        isStale: false,
        measuredAt,
      });
    }

    return buildPollutantMeasurement(key, fallbackCurrentVal, 'openmeteo-model', {
      observationBasis: 'hourly-model-point',
      observationCount: fallbackCurrentVal !== null ? 1 : 0,
      meetsCoverageRule: false,
      isStale: false,
      measuredAt,
    });
  };

  const currentPollutants: PollutantConcentration[] = [
    buildModelOrStationPollutant(
      'pm25',
      usableOpenAq?.pm25,
      airParsed.hourly.pm2_5,
      roundToOne(cur?.pm2_5),
    ),
    buildModelOrStationPollutant(
      'pm10',
      usableOpenAq?.pm10,
      airParsed.hourly.pm10,
      roundToOne(cur?.pm10),
    ),
    buildModelOrStationPollutant(
      'no2',
      usableOpenAq?.no2,
      airParsed.hourly.nitrogen_dioxide,
      roundToOne(cur?.nitrogen_dioxide),
    ),
    buildModelOrStationPollutant(
      'so2',
      usableOpenAq?.so2,
      airParsed.hourly.sulphur_dioxide,
      roundToOne(cur?.sulphur_dioxide),
    ),
    buildModelOrStationPollutant(
      'co',
      usableOpenAq?.coMgM3,
      airParsed.hourly.carbon_monoxide,
      convertCoUgToMg(cur?.carbon_monoxide),
      convertCoUgToMg,
    ),
    buildModelOrStationPollutant(
      'o3',
      usableOpenAq?.o3,
      airParsed.hourly.ozone,
      roundToOne(cur?.ozone),
    ),
  ];

  const cpcb = computeCpcbAqi(currentPollutants, {
    enforceMinimumPollutantRule: true,
    ignoreStale: true,
  });

  const weatherByTime = new Map<
    string,
    { temp: number | null; humidity: number | null; wind: number | null }
  >();
  if (weatherParsed?.hourly) {
    const wh = weatherParsed.hourly;
    wh.time.forEach((t, idx) => {
      weatherByTime.set(t, {
        temp: roundToOne(wh.temperature_2m?.[idx]),
        humidity: roundToOne(wh.relative_humidity_2m?.[idx]),
        wind: roundToOne(wh.wind_speed_10m?.[idx]),
      });
    });
  }

  const hourlyForecast: HourlyAirQualityPoint[] = [];
  const sliceEnd = Math.min(airParsed.hourly.time.length, currentIdx + 24);

  for (let i = currentIdx; i < sliceEnd; i++) {
    const timeIso = airParsed.hourly.time[i];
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
    const wMatch = weatherByTime.get(timeIso);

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
      temperatureC: wMatch?.temp ?? null,
      humidityPct: wMatch?.humidity ?? null,
      windSpeedKmh: wMatch?.wind ?? null,
    });
  }

  const weather: WeatherContext = {
    temperatureC: roundToOne(weatherParsed?.current?.temperature_2m),
    humidityPct: roundToOne(weatherParsed?.current?.relative_humidity_2m),
    windSpeedKmh: roundToOne(weatherParsed?.current?.wind_speed_10m),
    apparentTempC: roundToOne(weatherParsed?.current?.apparent_temperature),
  };

  const hasStationPollutant = currentPollutants.some(
    (p) => p.source === 'openaq-station',
  );
  const hasModelPollutant = currentPollutants.some(
    (p) => p.source === 'openmeteo-model',
  );

  const primarySource =
    hasStationPollutant && hasModelPollutant
      ? 'blended-station-model'
      : hasStationPollutant
        ? 'openaq-station'
        : 'openmeteo-model';

  const sourceLabel =
    primarySource === 'blended-station-model'
      ? 'OpenAQ Snapshot + Open-Meteo CAMS Forecast (Indicative)'
      : primarySource === 'openaq-station'
        ? 'OpenAQ Sensor Snapshot (Indicative)'
        : 'Modelled Air-Quality Estimate (Open-Meteo CAMS)';

  const sourceLimitations: string[] = [
    'Open-Meteo global atmospheric forecasts use CAMS (~40–45 km grid resolution) and reflect regional air-mass concentrations rather than hyper-local curbside spikes.',
    'Indian CPCB NAQI officially requires verified ground-station averages (24h with ≥16 hourly readings for PM2.5/PM10/NO₂/SO₂; 8h with ≥6 hourly readings for CO/O₃). Modelled rolling averages and single snapshots are explicitly classified as indicative CPCB-breakpoint estimates.',
  ];

  if (!usableOpenAq) {
    sourceLimitations.push(
      'No fresh OpenAQ v3 ground sensor reading was available for this location; pollutant concentrations reflect modelled regional estimates.',
    );
  }

  return {
    location: {
      ...location,
      timezone: airParsed.timezone ?? location.timezone ?? 'UTC',
    },
    fetchedAtIso: params.fetchedAtIso ?? new Date().toISOString(),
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
