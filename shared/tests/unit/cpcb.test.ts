import { describe, expect, it } from 'vitest';
import {
  buildPollutantMeasurement,
  categoryFromCpcbAqi,
  computeAveragedConcentration,
  computeCpcbAqi,
  computeCpcbSubIndex,
  computeCpcbSubIndexDetailed,
  computeRollingAverages,
  findBreakpointSegmentBinarySearch,
  healthAdvisoryForCpcbCategory,
  POLLUTANT_SPECS,
  type PollutantKey,
} from '../../src';

describe('CPCB Sub-Index & Binary Search Breakpoints', () => {
  it('maps all 6 CPCB NAQI category bands accurately across exact boundaries', () => {
    expect(categoryFromCpcbAqi(0)).toBe('Good');
    expect(categoryFromCpcbAqi(50)).toBe('Good');
    expect(categoryFromCpcbAqi(51)).toBe('Satisfactory');
    expect(categoryFromCpcbAqi(100)).toBe('Satisfactory');
    expect(categoryFromCpcbAqi(101)).toBe('Moderate');
    expect(categoryFromCpcbAqi(200)).toBe('Moderate');
    expect(categoryFromCpcbAqi(201)).toBe('Poor');
    expect(categoryFromCpcbAqi(300)).toBe('Poor');
    expect(categoryFromCpcbAqi(301)).toBe('Very Poor');
    expect(categoryFromCpcbAqi(400)).toBe('Very Poor');
    expect(categoryFromCpcbAqi(401)).toBe('Severe');
    expect(categoryFromCpcbAqi(500)).toBe('Severe');
    expect(healthAdvisoryForCpcbCategory('Good')).toContain('Minimal');
    expect(healthAdvisoryForCpcbCategory('Insufficient Data')).toContain('Insufficient');
  });

  it('computes exact CPCB breakpoint values and severe-range clamping for all 6 pollutants', () => {
    expect(computeCpcbSubIndex('pm25', 0)).toBe(0);
    expect(computeCpcbSubIndex('pm25', 30)).toBe(50);
    expect(computeCpcbSubIndex('pm25', 60)).toBe(100);
    expect(computeCpcbSubIndex('pm25', 90)).toBe(200);
    expect(computeCpcbSubIndex('pm25', 120)).toBe(300);
    expect(computeCpcbSubIndex('pm25', 250)).toBe(400);

    // Severe range (>250) and >500 ceiling cap
    const severeMid = computeCpcbSubIndexDetailed('pm25', 300);
    expect(severeMid?.category).toBe('Severe');
    expect(severeMid?.subIndex).toBeGreaterThan(400);
    expect(severeMid?.exceedsSevereScaleCeiling).toBe(false);

    const extreme = computeCpcbSubIndexDetailed('pm25', 900);
    expect(extreme?.subIndex).toBe(500);
    expect(extreme?.exceedsSevereScaleCeiling).toBe(true);

    // Every pollutant at zero, mid-band, and severe
    const keys: PollutantKey[] = ['pm25', 'pm10', 'no2', 'so2', 'co', 'o3'];
    for (const key of keys) {
      expect(computeCpcbSubIndex(key, 0)).toBe(0);
      expect(computeCpcbSubIndex(key, 10_000)).toBe(500);
    }
  });

  it('rejects null, undefined, NaN, Infinity, and negative concentrations', () => {
    expect(computeCpcbSubIndex('pm25', null)).toBeNull();
    expect(computeCpcbSubIndex('pm25', undefined)).toBeNull();
    expect(computeCpcbSubIndex('pm25', Number.NaN)).toBeNull();
    expect(computeCpcbSubIndex('pm25', Number.POSITIVE_INFINITY)).toBeNull();
    expect(computeCpcbSubIndex('pm25', -1)).toBeNull();
    expect(findBreakpointSegmentBinarySearch([], 10)).toBeNull();
    expect(
      findBreakpointSegmentBinarySearch(POLLUTANT_SPECS.pm25.boundedSegments, -5),
    ).toBeNull();
  });
});

describe('CPCB Aggregator & Official vs Indicative Classification', () => {
  it('enforces minimum 3 pollutants including PM2.5 or PM10 and handles insufficient data', () => {
    const onlyTwo = [
      buildPollutantMeasurement('pm25', 85, 'openmeteo-model'),
      buildPollutantMeasurement('no2', 40, 'openmeteo-model'),
    ];
    const insufficient = computeCpcbAqi(onlyTwo);
    expect(insufficient.aqi).toBeNull();
    expect(insufficient.category).toBe('Insufficient Data');
    expect(insufficient.classificationBasis).toBe('insufficient-data');
    expect(insufficient.meetsCpcbMinimumRule).toBe(false);

    // 3 non-PM pollutants also fail CPCB PM requirement
    const noPm = [
      buildPollutantMeasurement('no2', 40, 'openmeteo-model'),
      buildPollutantMeasurement('so2', 20, 'openmeteo-model'),
      buildPollutantMeasurement('o3', 55, 'openmeteo-model'),
    ];
    expect(computeCpcbAqi(noPm).aqi).toBeNull();
    expect(computeCpcbAqi(noPm).hasParticulateMatter).toBe(false);

    // Explicit opt-out of minimum rule still works for single-hour forecast points
    const relaxed = computeCpcbAqi(onlyTwo, { enforceMinimumPollutantRule: false });
    expect(relaxed.aqi).not.toBeNull();
    expect(relaxed.classificationBasis).toBe('indicative-modelled-estimate');

    // Empty measurements returns insufficient even when enforceMinimumRule=false
    expect(computeCpcbAqi([], { enforceMinimumPollutantRule: false }).aqi).toBeNull();
  });

  it('distinguishes Official CPCB Measured AQI from Indicative estimates and filters stale records', () => {
    const officialMeasurements = [
      buildPollutantMeasurement('pm25', 95, 'openaq-station', {
        observationBasis: '24h-verified-average',
        observationCount: 20,
        stationName: 'Mandir Marg',
        measuredAt: '2026-11-28T06:00:00Z',
      }),
      buildPollutantMeasurement('pm10', 180, 'openaq-station', {
        observationBasis: '24h-verified-average',
        observationCount: 18,
      }),
      buildPollutantMeasurement('no2', 52, 'openaq-station', {
        observationBasis: '24h-verified-average',
      }),
    ];
    const official = computeCpcbAqi(officialMeasurements);
    expect(official.classificationBasis).toBe('official-cpcb-measured');
    expect(official.meetsOfficialObservationCoverage).toBe(true);
    expect(official.dominantPollutant).toBe('pm25');
    expect(official.severeScaleNote).toBeNull();

    // Instantaneous station snapshot is NEVER labeled Official CPCB Measured
    const instantStation = [
      buildPollutantMeasurement('pm25', 95, 'openaq-station'),
      buildPollutantMeasurement('pm10', 180, 'openaq-station'),
      buildPollutantMeasurement('no2', 52, 'openaq-station'),
    ];
    expect(computeCpcbAqi(instantStation).classificationBasis).toBe(
      'indicative-modelled-estimate',
    );

    // Stale pollutant excluded by default, included when ignoreStale=false; severe ceiling triggers note
    const withStaleAndSevere = [
      buildPollutantMeasurement('pm25', 600, 'openmeteo-model', { isStale: true }),
      buildPollutantMeasurement('pm10', 120, 'openmeteo-model'),
      buildPollutantMeasurement('no2', 40, 'openmeteo-model'),
      buildPollutantMeasurement('o3', 30, 'openmeteo-model'),
    ];
    const filtered = computeCpcbAqi(withStaleAndSevere);
    expect(filtered.dominantPollutant).toBe('pm10');
    expect(filtered.severeScaleNote).toBeNull();

    const unfiltered = computeCpcbAqi(withStaleAndSevere, { ignoreStale: false });
    expect(unfiltered.aqi).toBe(500);
    expect(unfiltered.severeScaleNote).toContain('500');

    // Negative/non-finite measurement values normalize to null cleanly
    const bad = buildPollutantMeasurement('pm25', -10, 'openmeteo-model', {
      meetsCoverageRule: false,
    });
    expect(bad.value).toBeNull();
    expect(bad.meetsCoverageRule).toBe(false);

    // Direct negative/null PollutantConcentration records are safely skipped by computeCpcbAqi
    const handCraftedInvalid = { ...bad, value: -5 };
    expect(computeCpcbAqi([bad, handCraftedInvalid]).aqi).toBeNull();
  });
});

describe('CPCB Prefix-Sum Rolling Averages & Temporal Coverage Rules', () => {
  it('enforces 16/24h for PM2.5 and 6/8h for CO with exact decimal precision', () => {
    const pmSeries: (number | null | undefined)[] = Array.from({ length: 24 }, (_, i) =>
      i < 15 ? 100 : i === 15 ? 100 : null,
    );
    const rolling = computeRollingAverages('pm25', pmSeries);
    expect(rolling).toHaveLength(24);
    expect(rolling[14]?.meetsCoverageRule).toBe(false);
    expect(rolling[14]?.average).toBeNull();
    expect(rolling[15]?.meetsCoverageRule).toBe(true);
    expect(rolling[15]?.average).toBe(100);
    expect(rolling[23]?.validCount).toBe(16);

    const trailing = computeAveragedConcentration('pm25', pmSeries);
    expect(trailing.meetsCoverageRule).toBe(true);
    expect(trailing.average).toBe(100);

    // Insufficient trailing readings
    const sparse = computeAveragedConcentration('pm25', [50, null, -5, Number.NaN, 60]);
    expect(sparse.meetsCoverageRule).toBe(false);
    expect(sparse.average).toBeNull();
    expect(sparse.validCount).toBe(2);

    // CO uses 8h window (min 6) and 2-decimal precision
    const coSeries = [1.11, 1.12, 1.13, 1.14, 1.15, 1.16, 1.17, 1.18];
    const coRolling = computeRollingAverages('co', coSeries);
    expect(coRolling[4]?.average).toBeNull();
    expect(coRolling[5]?.average).toBe(1.14);
    expect(computeAveragedConcentration('co', coSeries).average).toBe(1.15);
  });
});
