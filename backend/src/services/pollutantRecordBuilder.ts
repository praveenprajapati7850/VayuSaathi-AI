import {
  buildPollutantMeasurement,
  computeAveragedConcentration,
  type DataSourceKind,
  type PollutantConcentration,
  type PollutantKey,
} from '@vayu/shared';
import { convertCoUgToMg, roundToOne } from '../providers/httpClient';
import type { OpenAqStationReading, OpenMeteoAirResponse } from '../providers/types';

function buildSinglePollutantRecord(params: {
  key: PollutantKey;
  stationVal: number | null | undefined;
  usableOpenAq: OpenAqStationReading | null;
  hourlySeries: readonly (number | null)[] | undefined;
  currentIdx: number;
  fallbackCurrentVal: number | null;
  measuredAt: string;
  transformFn?: (v: number | null | undefined) => number | null;
}): PollutantConcentration {
  const {
    key,
    stationVal,
    usableOpenAq,
    hourlySeries,
    currentIdx,
    fallbackCurrentVal,
    measuredAt,
  } = params;
  const transform = params.transformFn ?? roundToOne;

  if (usableOpenAq !== null && stationVal !== null && stationVal !== undefined) {
    return buildPollutantMeasurement(key, stationVal, 'openaq-station', {
      observationBasis: 'instantaneous-snapshot',
      observationCount: 1,
      meetsCoverageRule: false,
      isStale: false,
      stationName: usableOpenAq.stationName,
      measuredAt: usableOpenAq.lastUpdatedIso ?? measuredAt,
    });
  }

  const end = Math.min(hourlySeries?.length ?? 0, currentIdx + 1);
  const transformed: (number | null)[] = [];
  if (hourlySeries !== undefined) {
    for (let i = 0; i < end; i++) {
      transformed.push(transform(hourlySeries[i]));
    }
  }

  const rolling = computeAveragedConcentration(key, transformed);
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
}

/**
 * Builds the canonical 6-pollutant CPCB measurement array from OpenAQ and Open-Meteo series.
 *
 * @param airParsed - Validated Open-Meteo air-quality payload.
 * @param usableOpenAq - Fresh (non-stale) OpenAQ station reading or `null`.
 * @param currentIdx - Index of the current hour in `airParsed.hourly`.
 * @param measuredAt - ISO timestamp of the current observation.
 * @returns Array of 6 normalized {@link PollutantConcentration} records.
 * @complexity Time: O(n), Space: O(n).
 */
export function buildAllPollutantRecords(
  airParsed: OpenMeteoAirResponse,
  usableOpenAq: OpenAqStationReading | null,
  currentIdx: number,
  measuredAt: string,
): PollutantConcentration[] {
  const cur = airParsed.current;
  return [
    buildSinglePollutantRecord({
      key: 'pm25',
      stationVal: usableOpenAq?.pm25,
      usableOpenAq,
      hourlySeries: airParsed.hourly.pm2_5,
      currentIdx,
      fallbackCurrentVal: roundToOne(cur?.pm2_5),
      measuredAt,
    }),
    buildSinglePollutantRecord({
      key: 'pm10',
      stationVal: usableOpenAq?.pm10,
      usableOpenAq,
      hourlySeries: airParsed.hourly.pm10,
      currentIdx,
      fallbackCurrentVal: roundToOne(cur?.pm10),
      measuredAt,
    }),
    buildSinglePollutantRecord({
      key: 'no2',
      stationVal: usableOpenAq?.no2,
      usableOpenAq,
      hourlySeries: airParsed.hourly.nitrogen_dioxide,
      currentIdx,
      fallbackCurrentVal: roundToOne(cur?.nitrogen_dioxide),
      measuredAt,
    }),
    buildSinglePollutantRecord({
      key: 'so2',
      stationVal: usableOpenAq?.so2,
      usableOpenAq,
      hourlySeries: airParsed.hourly.sulphur_dioxide,
      currentIdx,
      fallbackCurrentVal: roundToOne(cur?.sulphur_dioxide),
      measuredAt,
    }),
    buildSinglePollutantRecord({
      key: 'co',
      stationVal: usableOpenAq?.coMgM3,
      usableOpenAq,
      hourlySeries: airParsed.hourly.carbon_monoxide,
      currentIdx,
      fallbackCurrentVal: convertCoUgToMg(cur?.carbon_monoxide),
      measuredAt,
      transformFn: convertCoUgToMg,
    }),
    buildSinglePollutantRecord({
      key: 'o3',
      stationVal: usableOpenAq?.o3,
      usableOpenAq,
      hourlySeries: airParsed.hourly.ozone,
      currentIdx,
      fallbackCurrentVal: roundToOne(cur?.ozone),
      measuredAt,
    }),
  ];
}

/**
 * Classifies the primary provenance source and display label across a pollutant list.
 *
 * @param pollutants - Evaluated pollutant measurements.
 * @returns Primary source enum and human-readable label.
 * @complexity Time: O(p), Space: O(1).
 */
export function resolveSnapshotSource(pollutants: readonly PollutantConcentration[]): {
  primarySource: DataSourceKind;
  sourceLabel: string;
} {
  const hasStation = pollutants.some((p) => p.source === 'openaq-station');
  const hasModel = pollutants.some((p) => p.source === 'openmeteo-model');

  if (hasStation && hasModel) {
    return {
      primarySource: 'blended-station-model',
      sourceLabel: 'OpenAQ Snapshot + Open-Meteo CAMS Forecast (Indicative)',
    };
  }
  if (hasStation) {
    return {
      primarySource: 'openaq-station',
      sourceLabel: 'OpenAQ Sensor Snapshot (Indicative)',
    };
  }
  return {
    primarySource: 'openmeteo-model',
    sourceLabel: 'Modelled Air-Quality Estimate (Open-Meteo CAMS)',
  };
}
