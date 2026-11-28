import type { CpcbCategory, PollutantKey } from '../types/air';

/** Official Indian CPCB NAQI upper-bound index thresholds (unitless 0–500 scale). */
export const CPCB_INDEX_BANDS = Object.freeze({
  GOOD_MAX: 50,
  SATISFACTORY_MAX: 100,
  MODERATE_MAX: 200,
  POOR_MAX: 300,
  VERY_POOR_MAX: 400,
  SEVERE_MIN: 401,
  SEVERE_CEILING: 500,
});

/** Minimum distinct pollutant sub-indices required by official Indian CPCB NAQI rules. */
export const CPCB_MIN_POLLUTANTS_REQUIRED = 3;

/** Official CPCB hourly coverage rules (16 of 24 hours; 6 of 8 hours). */
export const CPCB_COVERAGE_RULES = Object.freeze({
  HOURS_24_EXPECTED: 24,
  HOURS_24_MINIMUM: 16,
  HOURS_8_EXPECTED: 8,
  HOURS_8_MINIMUM: 6,
});

/** Indicative AQI caution thresholds applied to general vs. high-sensitivity households. */
export const ACTIVITY_WINDOW_THRESHOLDS = Object.freeze({
  SENSITIVE_HOUSEHOLD_AQI: 100,
  GENERAL_HOUSEHOLD_AQI: 150,
});

/** Single linear interpolation segment in an official CPCB NAQI breakpoint table. */
export interface CpcbBreakpointSegment {
  readonly cLow: number;
  readonly cHigh: number;
  readonly iLow: number;
  readonly iHigh: number;
}

/** Complete CPCB NAQI specification for a pollutant, including units and severe-range bounds. */
export interface PollutantCpcbSpec {
  readonly key: PollutantKey;
  readonly label: string;
  readonly unit: 'µg/m³' | 'mg/m³';
  readonly averagingPeriod: '24h' | '8h' | '1h';
  readonly expectedHourlyReadings: number;
  readonly minimumHourlyReadings: number;
  /** Pre-sorted, frozen bounded breakpoint segments for O(log k) binary search lookup. */
  readonly boundedSegments: readonly CpcbBreakpointSegment[];
  readonly severeThresholdExclusive: number;
  readonly severeNominalCeiling: number;
  readonly severeSlopeIndexPerUnit: number;
}

function freezeSegments(
  segments: CpcbBreakpointSegment[],
): readonly CpcbBreakpointSegment[] {
  return Object.freeze(segments.map((segment) => Object.freeze(segment)));
}

/**
 * Official Indian CPCB National Air Quality Index (NAQI) breakpoint tables.
 * Source: Central Pollution Control Board, MoEF&CC, Government of India (2014).
 * Units: µg/m³ for PM2.5, PM10, NO₂, SO₂, O₃; mg/m³ for CO.
 */
export const POLLUTANT_SPECS: Readonly<Record<PollutantKey, PollutantCpcbSpec>> =
  Object.freeze({
    pm25: Object.freeze({
      key: 'pm25',
      label: 'PM2.5',
      unit: 'µg/m³',
      averagingPeriod: '24h',
      expectedHourlyReadings: CPCB_COVERAGE_RULES.HOURS_24_EXPECTED,
      minimumHourlyReadings: CPCB_COVERAGE_RULES.HOURS_24_MINIMUM,
      boundedSegments: freezeSegments([
        { cLow: 0, cHigh: 30, iLow: 0, iHigh: 50 },
        { cLow: 30, cHigh: 60, iLow: 51, iHigh: 100 },
        { cLow: 60, cHigh: 90, iLow: 101, iHigh: 200 },
        { cLow: 90, cHigh: 120, iLow: 201, iHigh: 300 },
        { cLow: 120, cHigh: 250, iLow: 301, iHigh: 400 },
      ]),
      severeThresholdExclusive: 250,
      severeNominalCeiling: 380,
      severeSlopeIndexPerUnit: 99 / 130,
    }),
    pm10: Object.freeze({
      key: 'pm10',
      label: 'PM10',
      unit: 'µg/m³',
      averagingPeriod: '24h',
      expectedHourlyReadings: CPCB_COVERAGE_RULES.HOURS_24_EXPECTED,
      minimumHourlyReadings: CPCB_COVERAGE_RULES.HOURS_24_MINIMUM,
      boundedSegments: freezeSegments([
        { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
        { cLow: 50, cHigh: 100, iLow: 51, iHigh: 100 },
        { cLow: 100, cHigh: 250, iLow: 101, iHigh: 200 },
        { cLow: 250, cHigh: 350, iLow: 201, iHigh: 300 },
        { cLow: 350, cHigh: 430, iLow: 301, iHigh: 400 },
      ]),
      severeThresholdExclusive: 430,
      severeNominalCeiling: 510,
      severeSlopeIndexPerUnit: 99 / 80,
    }),
    no2: Object.freeze({
      key: 'no2',
      label: 'NO₂',
      unit: 'µg/m³',
      averagingPeriod: '24h',
      expectedHourlyReadings: CPCB_COVERAGE_RULES.HOURS_24_EXPECTED,
      minimumHourlyReadings: CPCB_COVERAGE_RULES.HOURS_24_MINIMUM,
      boundedSegments: freezeSegments([
        { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
        { cLow: 40, cHigh: 80, iLow: 51, iHigh: 100 },
        { cLow: 80, cHigh: 180, iLow: 101, iHigh: 200 },
        { cLow: 180, cHigh: 280, iLow: 201, iHigh: 300 },
        { cLow: 280, cHigh: 400, iLow: 301, iHigh: 400 },
      ]),
      severeThresholdExclusive: 400,
      severeNominalCeiling: 520,
      severeSlopeIndexPerUnit: 99 / 120,
    }),
    so2: Object.freeze({
      key: 'so2',
      label: 'SO₂',
      unit: 'µg/m³',
      averagingPeriod: '24h',
      expectedHourlyReadings: CPCB_COVERAGE_RULES.HOURS_24_EXPECTED,
      minimumHourlyReadings: CPCB_COVERAGE_RULES.HOURS_24_MINIMUM,
      boundedSegments: freezeSegments([
        { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
        { cLow: 40, cHigh: 80, iLow: 51, iHigh: 100 },
        { cLow: 80, cHigh: 380, iLow: 101, iHigh: 200 },
        { cLow: 380, cHigh: 800, iLow: 201, iHigh: 300 },
        { cLow: 800, cHigh: 1600, iLow: 301, iHigh: 400 },
      ]),
      severeThresholdExclusive: 1600,
      severeNominalCeiling: 2400,
      severeSlopeIndexPerUnit: 99 / 800,
    }),
    co: Object.freeze({
      key: 'co',
      label: 'CO',
      unit: 'mg/m³',
      averagingPeriod: '8h',
      expectedHourlyReadings: CPCB_COVERAGE_RULES.HOURS_8_EXPECTED,
      minimumHourlyReadings: CPCB_COVERAGE_RULES.HOURS_8_MINIMUM,
      boundedSegments: freezeSegments([
        { cLow: 0, cHigh: 1.0, iLow: 0, iHigh: 50 },
        { cLow: 1.0, cHigh: 2.0, iLow: 51, iHigh: 100 },
        { cLow: 2.0, cHigh: 10.0, iLow: 101, iHigh: 200 },
        { cLow: 10.0, cHigh: 17.0, iLow: 201, iHigh: 300 },
        { cLow: 17.0, cHigh: 34.0, iLow: 301, iHigh: 400 },
      ]),
      severeThresholdExclusive: 34.0,
      severeNominalCeiling: 51.0,
      severeSlopeIndexPerUnit: 99 / 17.0,
    }),
    o3: Object.freeze({
      key: 'o3',
      label: 'O₃',
      unit: 'µg/m³',
      averagingPeriod: '8h',
      expectedHourlyReadings: CPCB_COVERAGE_RULES.HOURS_8_EXPECTED,
      minimumHourlyReadings: CPCB_COVERAGE_RULES.HOURS_8_MINIMUM,
      boundedSegments: freezeSegments([
        { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
        { cLow: 50, cHigh: 100, iLow: 51, iHigh: 100 },
        { cLow: 100, cHigh: 168, iLow: 101, iHigh: 200 },
        { cLow: 168, cHigh: 208, iLow: 201, iHigh: 300 },
        { cLow: 208, cHigh: 748, iLow: 301, iHigh: 400 },
      ]),
      severeThresholdExclusive: 748,
      severeNominalCeiling: 1288,
      severeSlopeIndexPerUnit: 99 / 540,
    }),
  });

/** Official CPCB health impact guidance per AQI category. */
export const CPCB_HEALTH_ADVISORIES: Readonly<Record<CpcbCategory, string>> =
  Object.freeze({
    Good: 'Minimal health impact under standard CPCB bands.',
    Satisfactory: 'Minor breathing discomfort possible for sensitive people.',
    Moderate:
      'Breathing discomfort possible for people with lung or heart conditions, children, and older adults.',
    Poor: 'Breathing discomfort possible for most people on prolonged exposure.',
    'Very Poor':
      'Respiratory illness risk on prolonged exposure; limit outdoor exertion.',
    Severe:
      'Health impacts affect healthy people and seriously impact those with existing respiratory or cardiovascular disease.',
    'Insufficient Data':
      'Insufficient valid pollutant data to compute CPCB AQI (requires ≥3 pollutants including PM2.5 or PM10).',
  });
