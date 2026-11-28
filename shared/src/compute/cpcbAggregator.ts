import { CPCB_MIN_POLLUTANTS_REQUIRED, POLLUTANT_SPECS } from '../constants/cpcb';
import type {
  CpcbAqiResult,
  DataSourceKind,
  ObservationBasis,
  PollutantConcentration,
  PollutantKey,
  PollutantSubIndex,
} from '../types/air';
import {
  buildInsufficientCpcbResult,
  OFFICIAL_VERIFIED_BASES,
  resolveCpcbClassification,
} from './cpcbClassification';
import {
  computeCpcbSubIndexDetailed,
  healthAdvisoryForCpcbCategory,
} from './cpcbSubIndex';

/** Options controlling provenance metadata on a constructed pollutant observation. */
export interface BuildPollutantOptions {
  readonly observationBasis?: ObservationBasis;
  readonly observationCount?: number;
  readonly meetsCoverageRule?: boolean;
  readonly isStale?: boolean;
  readonly stationName?: string;
  readonly measuredAt?: string;
}

/**
 * Constructs a typed {@link PollutantConcentration} populated with canonical CPCB
 * units, required averaging period, and explicit coverage provenance.
 *
 * @param key - Pollutant identifier.
 * @param value - Numeric concentration or `null` when unavailable.
 * @param source - Provider provenance classification.
 * @param options - Optional averaging basis, sample count, staleness, and station info.
 * @returns Normalized `PollutantConcentration` record.
 * @complexity Time: O(1), Space: O(1).
 */
export function buildPollutantMeasurement(
  key: PollutantKey,
  value: number | null,
  source: DataSourceKind,
  options: BuildPollutantOptions = {},
): PollutantConcentration {
  const spec = POLLUTANT_SPECS[key];
  const observationBasis: ObservationBasis =
    options.observationBasis ??
    (source === 'openaq-station' ? 'instantaneous-snapshot' : 'hourly-model-point');

  const isOfficialBasis = OFFICIAL_VERIFIED_BASES.has(observationBasis);
  const meetsCoverageRule =
    options.meetsCoverageRule ??
    (isOfficialBasis &&
      (options.observationCount ?? spec.expectedHourlyReadings) >=
        spec.minimumHourlyReadings);

  const normalizedValue =
    value !== null && Number.isFinite(value) && value >= 0 ? value : null;

  return {
    key,
    label: spec.label,
    unit: spec.unit,
    value: normalizedValue,
    cpcbRequiredAveragingPeriod: spec.averagingPeriod,
    observationBasis,
    expectedObservationCount: spec.expectedHourlyReadings,
    meetsCoverageRule,
    source,
    ...(options.observationCount !== undefined
      ? { observationCount: options.observationCount }
      : {}),
    ...(options.isStale !== undefined ? { isStale: options.isStale } : {}),
    ...(options.stationName !== undefined ? { stationName: options.stationName } : {}),
    ...(options.measuredAt !== undefined ? { measuredAt: options.measuredAt } : {}),
  };
}

/**
 * Computes composite Indian CPCB NAQI across available pollutants in a single linear pass
 * (no sorting), selecting the maximum sub-index and classifying official vs. indicative provenance.
 *
 * @param measurements - List of pollutant measurements with explicit provenance.
 * @param options - Rule flags for minimum-3-pollutant enforcement and staleness filtering.
 * @returns Complete {@link CpcbAqiResult} including dominant pollutant and methodology notes.
 * @complexity Time: O(p log k) where p ≤ 6 pollutants and k = 5 segments, Space: O(p).
 */
export function computeCpcbAqi(
  measurements: readonly PollutantConcentration[],
  options: {
    readonly enforceMinimumPollutantRule?: boolean;
    readonly ignoreStale?: boolean;
  } = {},
): CpcbAqiResult {
  const enforceMinimumRule = options.enforceMinimumPollutantRule ?? true;
  const ignoreStale = options.ignoreStale ?? true;

  const subIndices: PollutantSubIndex[] = [];
  let dominant: PollutantSubIndex | null = null;
  let hasParticulateMatter = false;
  let exceedsSevereCount = 0;

  for (const item of measurements) {
    if (ignoreStale && item.isStale === true) continue;
    if (item.value === null) continue;
    const detailed = computeCpcbSubIndexDetailed(item.key, item.value);
    if (detailed === null) continue;

    const entry: PollutantSubIndex = {
      key: item.key,
      label: item.label,
      concentration: item.value,
      unit: item.unit,
      subIndex: detailed.subIndex,
      category: detailed.category,
      cpcbRequiredAveragingPeriod: item.cpcbRequiredAveragingPeriod,
      observationBasis: item.observationBasis,
      meetsCoverageRule: item.meetsCoverageRule,
      exceedsSevereScaleCeiling: detailed.exceedsSevereScaleCeiling,
      source: item.source,
    };

    subIndices.push(entry);
    if (entry.key === 'pm25' || entry.key === 'pm10') hasParticulateMatter = true;
    if (entry.exceedsSevereScaleCeiling) exceedsSevereCount += 1;
    if (dominant === null || entry.subIndex > dominant.subIndex) dominant = entry;
  }

  const availableCount = subIndices.length;
  const meetsCpcbMinimumRule =
    availableCount >= CPCB_MIN_POLLUTANTS_REQUIRED && hasParticulateMatter;

  if (dominant === null || (enforceMinimumRule && !meetsCpcbMinimumRule)) {
    return buildInsufficientCpcbResult(
      subIndices,
      meetsCpcbMinimumRule,
      availableCount,
      hasParticulateMatter,
    );
  }

  const classification = resolveCpcbClassification(subIndices, meetsCpcbMinimumRule);
  const severeScaleNote =
    exceedsSevereCount > 0
      ? 'One or more pollutants exceed the nominal CPCB 500 Severe ceiling; index is capped at 500 per standard scale convention while actual concentration remains above 400+ Severe threshold.'
      : null;

  return {
    aqi: dominant.subIndex,
    category: dominant.category,
    classificationBasis: classification.classificationBasis,
    classificationLabel: classification.classificationLabel,
    dominantPollutant: dominant.key,
    dominantLabel: dominant.label,
    subIndices,
    meetsCpcbMinimumRule,
    meetsOfficialObservationCoverage: classification.meetsOfficialCoverage,
    availableCount,
    hasParticulateMatter,
    severeScaleNote,
    methodologyNote: classification.methodologyNote,
    healthAdvisory: healthAdvisoryForCpcbCategory(dominant.category),
  };
}
