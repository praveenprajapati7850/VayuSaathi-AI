import type {
  AqiClassificationBasis,
  CpcbAqiResult,
  CpcbCategory,
  DataSourceKind,
  ObservationBasis,
  PollutantConcentration,
  PollutantKey,
  PollutantSubIndex,
} from '../../types/vayu';

interface BoundedBreakpointSegment {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
  category: Exclude<CpcbCategory, 'Insufficient Data' | 'Severe'>;
}

interface PollutantCpcbSpec {
  label: string;
  unit: 'µg/m³' | 'mg/m³';
  cpcbRequiredAveragingPeriod: '24h' | '8h';
  /** Minimum valid hourly observations required by CPCB NAQI (16/24 for 24h; 6/8 for 8h) */
  minHourlyObservations: number;
  expectedHourlyObservations: number;
  /** Published bounded segments covering Good (0-50) through Very Poor (301-400) */
  boundedSegments: BoundedBreakpointSegment[];
  /**
   * CPCB NAQI Severe band (401-500) is open-ended above this concentration threshold.
   * Per CPCB / IIT Kanpur NAQI methodology, Severe sub-indices above this threshold
   * continue linearly using the preceding Very Poor band slope:
   *   Ip = 401 + (Cp - severeThreshold) * ((400 - 301) / (vpHigh - vpLow))
   * and are capped at 500 when extrapolated beyond the 500 index ceiling, with explicit disclosure.
   */
  severeThreshold: number;
  severeContinuationSlope: number;
}

export const CPCB_POLLUTANT_SPECS: Record<PollutantKey, PollutantCpcbSpec> = {
  pm25: {
    label: 'PM2.5',
    unit: 'µg/m³',
    cpcbRequiredAveragingPeriod: '24h',
    minHourlyObservations: 16,
    expectedHourlyObservations: 24,
    boundedSegments: [
      { cLow: 0, cHigh: 30, iLow: 0, iHigh: 50, category: 'Good' },
      { cLow: 30, cHigh: 60, iLow: 51, iHigh: 100, category: 'Satisfactory' },
      { cLow: 60, cHigh: 90, iLow: 101, iHigh: 200, category: 'Moderate' },
      { cLow: 90, cHigh: 120, iLow: 201, iHigh: 300, category: 'Poor' },
      { cLow: 120, cHigh: 250, iLow: 301, iHigh: 400, category: 'Very Poor' },
    ],
    severeThreshold: 250,
    severeContinuationSlope: (400 - 301) / (250 - 120),
  },
  pm10: {
    label: 'PM10',
    unit: 'µg/m³',
    cpcbRequiredAveragingPeriod: '24h',
    minHourlyObservations: 16,
    expectedHourlyObservations: 24,
    boundedSegments: [
      { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50, category: 'Good' },
      { cLow: 50, cHigh: 100, iLow: 51, iHigh: 100, category: 'Satisfactory' },
      { cLow: 100, cHigh: 250, iLow: 101, iHigh: 200, category: 'Moderate' },
      { cLow: 250, cHigh: 350, iLow: 201, iHigh: 300, category: 'Poor' },
      { cLow: 350, cHigh: 430, iLow: 301, iHigh: 400, category: 'Very Poor' },
    ],
    severeThreshold: 430,
    severeContinuationSlope: (400 - 301) / (430 - 350),
  },
  no2: {
    label: 'NO₂',
    unit: 'µg/m³',
    cpcbRequiredAveragingPeriod: '24h',
    minHourlyObservations: 16,
    expectedHourlyObservations: 24,
    boundedSegments: [
      { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50, category: 'Good' },
      { cLow: 40, cHigh: 80, iLow: 51, iHigh: 100, category: 'Satisfactory' },
      { cLow: 80, cHigh: 180, iLow: 101, iHigh: 200, category: 'Moderate' },
      { cLow: 180, cHigh: 280, iLow: 201, iHigh: 300, category: 'Poor' },
      { cLow: 280, cHigh: 400, iLow: 301, iHigh: 400, category: 'Very Poor' },
    ],
    severeThreshold: 400,
    severeContinuationSlope: (400 - 301) / (400 - 280),
  },
  so2: {
    label: 'SO₂',
    unit: 'µg/m³',
    cpcbRequiredAveragingPeriod: '24h',
    minHourlyObservations: 16,
    expectedHourlyObservations: 24,
    boundedSegments: [
      { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50, category: 'Good' },
      { cLow: 40, cHigh: 80, iLow: 51, iHigh: 100, category: 'Satisfactory' },
      { cLow: 80, cHigh: 380, iLow: 101, iHigh: 200, category: 'Moderate' },
      { cLow: 380, cHigh: 800, iLow: 201, iHigh: 300, category: 'Poor' },
      { cLow: 800, cHigh: 1600, iLow: 301, iHigh: 400, category: 'Very Poor' },
    ],
    severeThreshold: 1600,
    severeContinuationSlope: (400 - 301) / (1600 - 800),
  },
  co: {
    label: 'CO',
    unit: 'mg/m³',
    cpcbRequiredAveragingPeriod: '8h',
    minHourlyObservations: 6,
    expectedHourlyObservations: 8,
    boundedSegments: [
      { cLow: 0, cHigh: 1.0, iLow: 0, iHigh: 50, category: 'Good' },
      { cLow: 1.0, cHigh: 2.0, iLow: 51, iHigh: 100, category: 'Satisfactory' },
      { cLow: 2.0, cHigh: 10.0, iLow: 101, iHigh: 200, category: 'Moderate' },
      { cLow: 10.0, cHigh: 17.0, iLow: 201, iHigh: 300, category: 'Poor' },
      { cLow: 17.0, cHigh: 34.0, iLow: 301, iHigh: 400, category: 'Very Poor' },
    ],
    severeThreshold: 34.0,
    severeContinuationSlope: (400 - 301) / (34.0 - 17.0),
  },
  o3: {
    label: 'O₃',
    unit: 'µg/m³',
    cpcbRequiredAveragingPeriod: '8h',
    minHourlyObservations: 6,
    expectedHourlyObservations: 8,
    boundedSegments: [
      { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50, category: 'Good' },
      { cLow: 50, cHigh: 100, iLow: 51, iHigh: 100, category: 'Satisfactory' },
      { cLow: 100, cHigh: 168, iLow: 101, iHigh: 200, category: 'Moderate' },
      { cLow: 168, cHigh: 208, iLow: 201, iHigh: 300, category: 'Poor' },
      { cLow: 208, cHigh: 748, iLow: 301, iHigh: 400, category: 'Very Poor' },
    ],
    severeThreshold: 748,
    severeContinuationSlope: (400 - 301) / (748 - 208),
  },
};

export interface SubIndexComputation {
  subIndex: number;
  exceedsSevereScaleCeiling: boolean;
}

export interface AveragedObservationResult {
  average: number | null;
  validCount: number;
  expectedCount: number;
  meetsCoverageRule: boolean;
}

/**
 * Computes a CPCB-compliant rolling average over hourly pollutant observations.
 * Enforces minimum coverage rules: >= 16 of 24 hours for 24h pollutants, >= 6 of 8 hours for 8h pollutants.
 */
export function computeAveragedConcentration(
  key: PollutantKey,
  hourlyValues: Array<number | null | undefined>,
): AveragedObservationResult {
  const spec = CPCB_POLLUTANT_SPECS[key];
  const windowSlice = hourlyValues.slice(-spec.expectedHourlyObservations);
  const validValues = windowSlice.filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0,
  );

  const meetsCoverageRule = validValues.length >= spec.minHourlyObservations;
  if (validValues.length === 0 || !meetsCoverageRule) {
    return {
      average: null,
      validCount: validValues.length,
      expectedCount: spec.expectedHourlyObservations,
      meetsCoverageRule: false,
    };
  }

  const rawMean = validValues.reduce((sum, v) => sum + v, 0) / validValues.length;
  const rounded =
    key === 'co' ? Math.round(rawMean * 100) / 100 : Math.round(rawMean * 10) / 10;

  return {
    average: rounded,
    validCount: validValues.length,
    expectedCount: spec.expectedHourlyObservations,
    meetsCoverageRule: true,
  };
}

export function categoryFromCpcbAqi(
  aqi: number,
): Exclude<CpcbCategory, 'Insufficient Data'> {
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Satisfactory';
  if (aqi <= 200) return 'Moderate';
  if (aqi <= 300) return 'Poor';
  if (aqi <= 400) return 'Very Poor';
  return 'Severe';
}

export function getCpcbHealthAdvisory(category: CpcbCategory): string {
  switch (category) {
    case 'Good':
      return 'Minimal health impact expected under CPCB categories. Generally suitable for outdoor activity and natural cross-ventilation.';
    case 'Satisfactory':
      return 'Minor breathing discomfort possible for unusually sensitive people; general outdoor activity remains acceptable for most people.';
    case 'Moderate':
      return 'Breathing discomfort possible for people with asthma, lung or heart conditions, children, and older adults during prolonged exertion.';
    case 'Poor':
      return 'Breathing discomfort on prolonged exposure for most people; sensitive groups should shorten outdoor exertion and consider indoor filtration.';
    case 'Very Poor':
      return 'Respiratory illness risk on prolonged exposure. Shift exercise indoors, limit window opening during peak hours, and consider fitted N95 protection in transit.';
    case 'Severe':
      return 'Severe CPCB threshold affecting healthy individuals and strongly impacting sensitive groups; avoid outdoor exertion.';
    case 'Insufficient Data':
      return 'Insufficient valid pollutant coverage to compute an Indian CPCB AQI (requires at least 3 valid pollutants including PM2.5 or PM10).';
  }
}

/**
 * Linear interpolation using the published Indian CPCB NAQI sub-index formula:
 *   Ip = [ (IHi - ILo) / (BPHi - BPLo) ] * (Cp - BPLo) + ILo
 *
 * For concentrations exceeding the Severe open-ended threshold (e.g. PM2.5 > 250 µg/m³),
 * applies the documented CPCB slope-continuation rule from the Very Poor band and reports
 * `exceedsSevereScaleCeiling: true` whenever linear extrapolation exceeds 500.
 */
export function computeCpcbSubIndexDetailed(
  key: PollutantKey,
  rawConcentration: number | null | undefined,
): SubIndexComputation | null {
  if (
    rawConcentration === null ||
    rawConcentration === undefined ||
    !Number.isFinite(rawConcentration) ||
    rawConcentration < 0
  ) {
    return null;
  }

  const spec = CPCB_POLLUTANT_SPECS[key];
  const conc =
    key === 'co'
      ? Math.round(rawConcentration * 100) / 100
      : Math.round(rawConcentration * 10) / 10;

  for (let idx = 0; idx < spec.boundedSegments.length; idx++) {
    const seg = spec.boundedSegments[idx];
    const isFirst = idx === 0;
    const inRange = isFirst
      ? conc >= seg.cLow && conc <= seg.cHigh
      : conc > seg.cLow && conc <= seg.cHigh;

    if (inRange) {
      const ratio = (seg.iHigh - seg.iLow) / (seg.cHigh - seg.cLow);
      return {
        subIndex: Math.round(ratio * (conc - seg.cLow) + seg.iLow),
        exceedsSevereScaleCeiling: false,
      };
    }
  }

  // Open-ended Severe band (> 400): CPCB continuation using preceding Very Poor slope
  const extrapolated =
    401 + (conc - spec.severeThreshold) * spec.severeContinuationSlope;
  const rounded = Math.round(extrapolated);
  return {
    subIndex: Math.min(500, Math.max(401, rounded)),
    exceedsSevereScaleCeiling: rounded > 500,
  };
}

export function computeCpcbSubIndex(
  key: PollutantKey,
  rawConcentration: number | null | undefined,
): number | null {
  return computeCpcbSubIndexDetailed(key, rawConcentration)?.subIndex ?? null;
}

export function isOfficialMeasuredPollutant(m: PollutantConcentration): boolean {
  const requiredPeriod = CPCB_POLLUTANT_SPECS[m.key].cpcbRequiredAveragingPeriod;
  const requiredBasis: ObservationBasis =
    requiredPeriod === '24h' ? '24h-verified-average' : '8h-verified-average';
  return (
    m.source === 'openaq-station' &&
    m.observationBasis === requiredBasis &&
    m.meetsCoverageRule &&
    m.isStale !== true
  );
}

export function computeCpcbAqi(
  measurements: PollutantConcentration[],
  options: { enforceMinimumPollutantRule?: boolean; ignoreStale?: boolean } = {},
): CpcbAqiResult {
  const enforceMinimumRule = options.enforceMinimumPollutantRule ?? true;
  const ignoreStale = options.ignoreStale ?? true;
  const subIndices: PollutantSubIndex[] = [];
  let officialMeasuredCount = 0;
  let officialHasParticulate = false;

  for (const m of measurements) {
    if (ignoreStale && m.isStale) {
      continue;
    }
    if (m.value === null || !Number.isFinite(m.value) || m.value < 0) {
      continue;
    }
    const computed = computeCpcbSubIndexDetailed(m.key, m.value);
    if (!computed) {
      continue;
    }

    if (isOfficialMeasuredPollutant(m)) {
      officialMeasuredCount += 1;
      if (m.key === 'pm25' || m.key === 'pm10') {
        officialHasParticulate = true;
      }
    }

    subIndices.push({
      key: m.key,
      label: m.label,
      concentration: m.value,
      unit: m.unit,
      subIndex: computed.subIndex,
      category: categoryFromCpcbAqi(computed.subIndex),
      cpcbRequiredAveragingPeriod: m.cpcbRequiredAveragingPeriod,
      observationBasis: m.observationBasis,
      meetsCoverageRule: m.meetsCoverageRule,
      exceedsSevereScaleCeiling: computed.exceedsSevereScaleCeiling,
      source: m.source,
    });
  }

  const hasParticulateMatter = subIndices.some(
    (s) => s.key === 'pm25' || s.key === 'pm10',
  );
  const availableCount = subIndices.length;
  const meetsCpcbMinimumRule = availableCount >= 3 && hasParticulateMatter;
  const meetsOfficialObservationCoverage =
    officialMeasuredCount >= 3 && officialHasParticulate;

  if (subIndices.length === 0 || (enforceMinimumRule && !meetsCpcbMinimumRule)) {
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
        'Indian CPCB NAQI requires non-stale valid values for at least 3 pollutants, including PM2.5 or PM10.',
      healthAdvisory: getCpcbHealthAdvisory('Insufficient Data'),
    };
  }

  const sorted = [...subIndices].sort((a, b) => b.subIndex - a.subIndex);
  const dominant = sorted[0];
  const category = categoryFromCpcbAqi(dominant.subIndex);

  const classificationBasis: AqiClassificationBasis = meetsOfficialObservationCoverage
    ? 'official-cpcb-measured'
    : 'indicative-modelled-estimate';

  const classificationLabel =
    classificationBasis === 'official-cpcb-measured'
      ? 'Official Measured CPCB AQI'
      : 'Indicative CPCB-Breakpoint Estimate';

  const anyAboveCeiling = sorted.some((s) => s.exceedsSevereScaleCeiling);
  const severeScaleNote = anyAboveCeiling
    ? 'One or more pollutants exceed the open-ended CPCB Severe linear continuation ceiling (500); index is capped at 500 with Severe classification.'
    : dominant.category === 'Severe'
      ? 'Computed within the open-ended CPCB Severe band (>400) using documented linear continuation of the preceding Very Poor slope.'
      : null;

  const methodologyNote =
    classificationBasis === 'official-cpcb-measured'
      ? 'Computed from verified station measurements satisfying CPCB averaging periods (24h/8h), minimum observation coverage (16/24h or 6/8h), and >=3 pollutant rules.'
      : 'Indicative estimate applying official Indian CPCB NAQI breakpoints to modelled forecast or unaveraged observations; not an official CPCB regulatory station bulletin.';

  return {
    aqi: dominant.subIndex,
    category,
    classificationBasis,
    classificationLabel,
    dominantPollutant: dominant.key,
    dominantLabel: dominant.label,
    subIndices: sorted,
    meetsCpcbMinimumRule,
    meetsOfficialObservationCoverage,
    availableCount,
    hasParticulateMatter,
    severeScaleNote,
    methodologyNote,
    healthAdvisory: getCpcbHealthAdvisory(category),
  };
}

export function buildPollutantMeasurement(
  key: PollutantKey,
  value: number | null,
  source: DataSourceKind,
  options: {
    observationBasis?: ObservationBasis;
    observationCount?: number;
    meetsCoverageRule?: boolean;
    isStale?: boolean;
    stationName?: string;
    measuredAt?: string;
  } = {},
): PollutantConcentration {
  const spec = CPCB_POLLUTANT_SPECS[key];
  const defaultBasis: ObservationBasis =
    source === 'openaq-station' ? 'instantaneous-snapshot' : 'hourly-model-point';
  const observationBasis = options.observationBasis ?? defaultBasis;
  const meetsCoverageRule =
    options.meetsCoverageRule ??
    (observationBasis === '24h-verified-average' ||
      observationBasis === '8h-verified-average' ||
      observationBasis === 'rolling-model-average');

  return {
    key,
    label: spec.label,
    unit: spec.unit,
    value,
    cpcbRequiredAveragingPeriod: spec.cpcbRequiredAveragingPeriod,
    observationBasis,
    observationCount: options.observationCount,
    expectedObservationCount: spec.expectedHourlyObservations,
    meetsCoverageRule,
    isStale: options.isStale ?? false,
    source,
    stationName: options.stationName,
    measuredAt: options.measuredAt,
  };
}
