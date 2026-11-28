import type {
  AqiClassificationBasis,
  CpcbAqiResult,
  ObservationBasis,
  PollutantSubIndex,
} from '../types/air';
import { healthAdvisoryForCpcbCategory } from './cpcbSubIndex';

/** Observation bases that satisfy regulatory CPCB verified averaging requirements. */
export const OFFICIAL_VERIFIED_BASES: ReadonlySet<ObservationBasis> = new Set([
  '24h-verified-average',
  '8h-verified-average',
  '1h-verified-average',
]);

/**
 * Builds the canonical insufficient-data CPCB result when minimum pollutant rules fail.
 *
 * @param subIndices - Any individually computable sub-indices.
 * @param meetsCpcbMinimumRule - Whether the ≥3 pollutants + PM rule was met.
 * @param availableCount - Number of valid sub-indices evaluated.
 * @param hasParticulateMatter - Whether PM2.5 or PM10 was present.
 * @returns Insufficient-data {@link CpcbAqiResult}.
 * @complexity O(1)
 */
export function buildInsufficientCpcbResult(
  subIndices: PollutantSubIndex[],
  meetsCpcbMinimumRule: boolean,
  availableCount: number,
  hasParticulateMatter: boolean,
): CpcbAqiResult {
  return {
    aqi: null,
    category: 'Insufficient Data',
    classificationBasis: 'insufficient-data',
    classificationLabel: 'Insufficient Data for CPCB AQI',
    dominantPollutant: null,
    dominantLabel: null,
    subIndices,
    meetsCpcbMinimumRule,
    meetsOfficialObservationCoverage: false,
    availableCount,
    hasParticulateMatter,
    severeScaleNote: null,
    methodologyNote:
      'Indian CPCB NAQI requires at least 3 pollutants (including PM2.5 or PM10) with valid concentrations.',
    healthAdvisory: healthAdvisoryForCpcbCategory('Insufficient Data'),
  };
}

/**
 * Classifies whether evaluated sub-indices qualify as Official CPCB Measured AQI
 * or Indicative CPCB-Breakpoint Estimate.
 *
 * @param subIndices - Computed pollutant sub-indices.
 * @param meetsCpcbMinimumRule - Whether ≥3 pollutants including PM were present.
 * @returns Classification basis, display label, coverage flag, and methodology note.
 * @complexity O(p) where p <= 6
 */
export function resolveCpcbClassification(
  subIndices: readonly PollutantSubIndex[],
  meetsCpcbMinimumRule: boolean,
): {
  classificationBasis: AqiClassificationBasis;
  classificationLabel: string;
  meetsOfficialCoverage: boolean;
  methodologyNote: string;
} {
  const hasAllVerifiedGroundStationCoverage =
    subIndices.length > 0 &&
    subIndices.every(
      (item) =>
        item.source === 'openaq-station' &&
        OFFICIAL_VERIFIED_BASES.has(item.observationBasis) &&
        item.meetsCoverageRule,
    );

  if (meetsCpcbMinimumRule && hasAllVerifiedGroundStationCoverage) {
    return {
      classificationBasis: 'official-cpcb-measured',
      classificationLabel: 'Official CPCB Measured AQI',
      meetsOfficialCoverage: true,
      methodologyNote:
        'Computed per Indian CPCB NAQI methodology from verified ground-station pollutant averages meeting CPCB temporal coverage requirements.',
    };
  }

  return {
    classificationBasis: 'indicative-modelled-estimate',
    classificationLabel: 'Indicative CPCB-Breakpoint Estimate',
    meetsOfficialCoverage: false,
    methodologyNote:
      'Indicative estimate applying official Indian CPCB NAQI breakpoints to modelled forecast or instantaneous snapshot observations. Not an official regulatory 24h/8h CPCB bulletin.',
  };
}
