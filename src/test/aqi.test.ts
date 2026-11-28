import { describe, expect, it } from 'vitest';
import {
  analyzeForecastActivityWindows,
  assessAtmosphericStagnation,
  buildPollutantMeasurement,
  calculateCommuteRow,
  calculateRoomCadr,
  calculateTripCo2Kg,
  CO2_ACCOUNTING_BOUNDARY,
  compareAllCommuteModes,
  computeAveragedConcentration,
  computeCpcbAqi,
  computeCpcbSubIndex,
  DEFAULT_COMMUTE_ASSUMPTIONS,
  DOCUMENTED_EMISSION_FACTORS,
  INDOOR_MODEL_BOUNDS,
  recommendIndoorInterventions,
  simulateWhatIfCommute,
  validateRoomInput,
} from '../lib/aqiCompute';
import type {
  HourlyAirQualityPoint,
  PollutantKey,
  TransportModeId,
  WeatherContext,
} from '../types/vayu';

function makeHourlySequence(
  entries: Array<{
    timeIso: string;
    hourLabel: string;
    pm25: number | null;
    pm10?: number | null;
    o3?: number | null;
    aqi: number | null;
    dominant?: 'pm25' | 'pm10' | 'o3' | 'no2' | null;
  }>,
): HourlyAirQualityPoint[] {
  return entries.map((e) => ({
    timeIso: e.timeIso,
    hourLabel: e.hourLabel,
    pm25: e.pm25,
    pm10: e.pm10 ?? null,
    no2: 20,
    o3: e.o3 ?? 35,
    so2: 10,
    coUgM3: 400,
    estimatedAqi: e.aqi,
    dominantPollutant: e.dominant ?? (e.aqi !== null ? 'pm25' : null),
    category:
      e.aqi === null
        ? 'Insufficient Data'
        : e.aqi <= 50
          ? 'Good'
          : e.aqi <= 100
            ? 'Satisfactory'
            : e.aqi <= 200
              ? 'Moderate'
              : e.aqi <= 300
                ? 'Poor'
                : e.aqi <= 400
                  ? 'Very Poor'
                  : 'Severe',
    temperatureC: 24,
    humidityPct: 55,
    windSpeedKmh: 8,
  }));
}

describe('Tier 1 — Indian CPCB NAQI Computation Engine', () => {
  it('interpolates every exact CPCB breakpoint boundary across all 6 pollutants', () => {
    const exactTable: Record<PollutantKey, Array<[number, number]>> = {
      pm25: [
        [0, 0],
        [30, 50],
        [60, 100],
        [90, 200],
        [120, 300],
        [250, 400],
      ],
      pm10: [
        [0, 0],
        [50, 50],
        [100, 100],
        [250, 200],
        [350, 300],
        [430, 400],
      ],
      no2: [
        [0, 0],
        [40, 50],
        [80, 100],
        [180, 200],
        [280, 300],
        [400, 400],
      ],
      o3: [
        [0, 0],
        [50, 50],
        [100, 100],
        [168, 200],
        [208, 300],
        [748, 400],
      ],
      so2: [
        [0, 0],
        [40, 50],
        [80, 100],
        [380, 200],
        [800, 300],
        [1600, 400],
      ],
      co: [
        [0, 0],
        [1, 50],
        [2, 100],
        [10, 200],
        [17, 300],
        [34, 400],
      ],
    };

    for (const [pollutant, pairs] of Object.entries(exactTable) as Array<
      [PollutantKey, Array<[number, number]>]
    >) {
      for (const [conc, expectedIndex] of pairs) {
        expect(computeCpcbSubIndex(pollutant, conc)).toBe(expectedIndex);
      }
    }
  });

  it('rejects negative, NaN, and non-finite pollutant concentrations', () => {
    expect(computeCpcbSubIndex('pm25', -1)).toBeNull();
    expect(computeCpcbSubIndex('pm10', Number.NaN)).toBeNull();
    expect(computeCpcbSubIndex('no2', Number.POSITIVE_INFINITY)).toBeNull();
    expect(computeCpcbSubIndex('co', Number.NEGATIVE_INFINITY)).toBeNull();
  });

  it('continues Severe slope beyond 400 with explicit CPCB cap at 500 and disclosure note', () => {
    const midSevere = computeCpcbSubIndex('pm25', 315);
    expect(midSevere).toBeGreaterThan(400);
    expect(midSevere).toBeLessThanOrEqual(500);

    const cappedSevere = computeCpcbSubIndex('pm25', 450);
    expect(cappedSevere).toBe(500);

    const readings = [
      buildPollutantMeasurement('pm25', 450, 'openmeteo-model', {
        observationBasis: 'rolling-model-average',
        observationCount: 24,
        meetsCoverageRule: true,
      }),
      buildPollutantMeasurement('pm10', 300, 'openmeteo-model', {
        observationBasis: 'rolling-model-average',
        observationCount: 24,
        meetsCoverageRule: true,
      }),
      buildPollutantMeasurement('no2', 50, 'openmeteo-model', {
        observationBasis: 'rolling-model-average',
        observationCount: 24,
        meetsCoverageRule: true,
      }),
    ];
    const result = computeCpcbAqi(readings);
    expect(result.aqi).toBe(500);
    expect(result.category).toBe('Severe');
    expect(result.severeScaleNote).toBeTruthy();
  });

  it('enforces 16/24h and 6/8h rolling coverage rules and ignores negative/NaN series entries', () => {
    const valid24 = computeAveragedConcentration('pm25', Array(16).fill(45));
    expect(valid24.meetsCoverageRule).toBe(true);
    expect(valid24.average).toBe(45);

    const sparse24 = computeAveragedConcentration('pm25', Array(15).fill(45));
    expect(sparse24.meetsCoverageRule).toBe(false);
    expect(sparse24.average).toBeNull();

    const dirty24 = computeAveragedConcentration('pm10', [
      ...Array(15).fill(60),
      -20,
      Number.NaN,
      null,
    ]);
    expect(dirty24.meetsCoverageRule).toBe(false);

    const valid8 = computeAveragedConcentration('o3', Array(6).fill(80));
    expect(valid8.meetsCoverageRule).toBe(true);
    expect(valid8.average).toBe(80);

    const sparse8 = computeAveragedConcentration('co', Array(5).fill(1.2));
    expect(sparse8.meetsCoverageRule).toBe(false);
    expect(sparse8.average).toBeNull();
  });

  it('separates official CPCB regulatory AQI from indicative models, snapshots, and wrong averaging periods', () => {
    // Single instantaneous OpenAQ snapshot must NEVER be labeled official CPCB AQI
    const instantStation = [
      buildPollutantMeasurement('pm25', 85, 'openaq-station', {
        observationBasis: 'instantaneous-snapshot',
        observationCount: 1,
        meetsCoverageRule: false,
      }),
      buildPollutantMeasurement('pm10', 140, 'openaq-station', {
        observationBasis: 'instantaneous-snapshot',
        observationCount: 1,
        meetsCoverageRule: false,
      }),
      buildPollutantMeasurement('no2', 42, 'openaq-station', {
        observationBasis: 'instantaneous-snapshot',
        observationCount: 1,
        meetsCoverageRule: false,
      }),
    ];

    const stationRes = computeCpcbAqi(instantStation);
    expect(stationRes.meetsOfficialObservationCoverage).toBe(false);
    expect(stationRes.classificationBasis).toBe('indicative-modelled-estimate');
    expect(stationRes.classificationLabel).toMatch(/Indicative/i);

    // Wrong averaging period: 8h-verified-average for PM2.5 (requires 24h) must NOT qualify as official
    const wrongPeriod = [
      buildPollutantMeasurement('pm25', 85, 'openaq-station', {
        observationBasis: '8h-verified-average',
        observationCount: 8,
        meetsCoverageRule: true,
      }),
      buildPollutantMeasurement('pm10', 140, 'openaq-station', {
        observationBasis: '24h-verified-average',
        observationCount: 20,
        meetsCoverageRule: true,
      }),
      buildPollutantMeasurement('no2', 42, 'openaq-station', {
        observationBasis: '24h-verified-average',
        observationCount: 20,
        meetsCoverageRule: true,
      }),
    ];
    const wrongPeriodRes = computeCpcbAqi(wrongPeriod);
    expect(wrongPeriodRes.meetsOfficialObservationCoverage).toBe(false);
    expect(wrongPeriodRes.classificationBasis).toBe('indicative-modelled-estimate');

    // Genuine verified 24h ground-station averages qualify as official
    const officialStation = [
      buildPollutantMeasurement('pm25', 85, 'openaq-station', {
        observationBasis: '24h-verified-average',
        observationCount: 20,
        meetsCoverageRule: true,
      }),
      buildPollutantMeasurement('pm10', 140, 'openaq-station', {
        observationBasis: '24h-verified-average',
        observationCount: 20,
        meetsCoverageRule: true,
      }),
      buildPollutantMeasurement('no2', 42, 'openaq-station', {
        observationBasis: '24h-verified-average',
        observationCount: 20,
        meetsCoverageRule: true,
      }),
    ];
    const officialRes = computeCpcbAqi(officialStation);
    expect(officialRes.meetsOfficialObservationCoverage).toBe(true);
    expect(officialRes.classificationBasis).toBe('official-cpcb-measured');
  });

  it('returns Insufficient Data when fewer than 3 pollutants or no PM2.5/PM10 are valid', () => {
    const gasOnly = [
      buildPollutantMeasurement('no2', 40, 'openmeteo-model', {
        observationBasis: 'rolling-model-average',
        observationCount: 24,
        meetsCoverageRule: true,
      }),
      buildPollutantMeasurement('so2', 15, 'openmeteo-model', {
        observationBasis: 'rolling-model-average',
        observationCount: 24,
        meetsCoverageRule: true,
      }),
      buildPollutantMeasurement('o3', 50, 'openmeteo-model', {
        observationBasis: 'rolling-model-average',
        observationCount: 8,
        meetsCoverageRule: true,
      }),
    ];
    const res = computeCpcbAqi(gasOnly);
    expect(res.aqi).toBeNull();
    expect(res.category).toBe('Insufficient Data');

    const twoOnly = [
      buildPollutantMeasurement('pm25', 45, 'openmeteo-model', {
        observationBasis: 'rolling-model-average',
        meetsCoverageRule: true,
      }),
      buildPollutantMeasurement('pm10', 80, 'openmeteo-model', {
        observationBasis: 'rolling-model-average',
        meetsCoverageRule: true,
      }),
    ];
    expect(computeCpcbAqi(twoOnly).aqi).toBeNull();
  });

  it('excludes stale and negative pollutant readings from AQI calculation', () => {
    const stalePm = [
      buildPollutantMeasurement('pm25', 999, 'openaq-station', {
        observationBasis: 'instantaneous-snapshot',
        isStale: true,
      }),
      buildPollutantMeasurement('pm10', -10, 'openmeteo-model', {
        observationBasis: 'rolling-model-average',
      }),
      buildPollutantMeasurement('no2', 40, 'openmeteo-model', {
        observationBasis: 'rolling-model-average',
      }),
    ];
    const res = computeCpcbAqi(stalePm);
    expect(res.aqi).toBeNull();
    expect(res.category).toBe('Insufficient Data');
  });
});

describe('Tier 1 — Forecast Activity Window Engine', () => {
  it('rejects non-contiguous gaps and never stitches missing hours into a contiguous block', () => {
    const gapped = makeHourlySequence([
      { timeIso: '2026-11-27T08:00', hourLabel: '8:00 AM', pm25: 30, aqi: 50 },
      { timeIso: '2026-11-27T09:00', hourLabel: '9:00 AM', pm25: 32, aqi: 53 },
      { timeIso: '2026-11-27T11:00', hourLabel: '11:00 AM', pm25: 34, aqi: 56 },
      { timeIso: '2026-11-27T12:00', hourLabel: '12:00 PM', pm25: 35, aqi: 58 },
    ]);
    const analysis = analyzeForecastActivityWindows(gapped, { windowSizeHours: 2 });
    expect(analysis.allWindows.length).toBe(2);
    expect(analysis.allWindows.some((w) => w.startLabel === '9:00 AM')).toBe(false);
    expect(analysis.dataQualityWarnings.length).toBeGreaterThanOrEqual(1);
  });

  it('deduplicates duplicate timestamps, handles empty forecasts, and flags non-hourly intervals', () => {
    const emptyAnalysis = analyzeForecastActivityWindows([], { windowSizeHours: 2 });
    expect(emptyAnalysis.bestWindow).toBeNull();
    expect(emptyAnalysis.hasLowerExposureOutdoorWindow).toBe(false);

    const nonHourly = makeHourlySequence([
      { timeIso: '2026-11-27T08:00', hourLabel: '8:00 AM', pm25: 30, aqi: 50 },
      { timeIso: '2026-11-27T08:00', hourLabel: '8:00 AM', pm25: 30, aqi: 50 },
      { timeIso: '2026-11-27T08:30', hourLabel: '8:30 AM', pm25: 31, aqi: 52 },
    ]);
    const analysis = analyzeForecastActivityWindows(nonHourly, { windowSizeHours: 2 });
    expect(analysis.detectedResolutionMinutes).toBe(30);
    expect(analysis.allWindows.length).toBe(0);
    expect(analysis.bestWindow).toBeNull();
    expect(analysis.dataQualityWarnings.length).toBeGreaterThanOrEqual(2);
  });

  it('applies stricter thresholds for sensitive households and flags PM2.5 vs Ozone conflicts', () => {
    const forecast = makeHourlySequence([
      { timeIso: '2026-11-27T13:00', hourLabel: '1:00 PM', pm25: 30, o3: 150, aqi: 160, dominant: 'o3' },
      { timeIso: '2026-11-27T14:00', hourLabel: '2:00 PM', pm25: 28, o3: 160, aqi: 170, dominant: 'o3' },
      { timeIso: '2026-11-27T15:00', hourLabel: '3:00 PM', pm25: 75, o3: 45, aqi: 150, dominant: 'pm25' },
      { timeIso: '2026-11-27T16:00', hourLabel: '4:00 PM', pm25: 72, o3: 40, aqi: 140, dominant: 'pm25' },
    ]);

    const asthmaAnalysis = analyzeForecastActivityWindows(forecast, {
      windowSizeHours: 2,
      sensitivityGroups: ['asthma-respiratory'],
    });
    expect(asthmaAnalysis.appliedAqiThreshold).toBe(100);
    expect(asthmaAnalysis.hasLowerExposureOutdoorWindow).toBe(false);
    expect(asthmaAnalysis.pollutantConflictNote).toMatch(/o3|ozone/i);
    expect(asthmaAnalysis.medicalSafetyDisclaimer).toMatch(/not constitute medical safety/i);
  });
});

describe('Tier 1 — Indoor CADR & Concentration Scenario Models', () => {
  it('validates all room bounds strictly and separates deterministic CADR from scenario estimates', () => {
    const baseValid = {
      roomName: 'Room',
      lengthFt: 15,
      widthFt: 12,
      heightFt: 10,
      cookingFuel: 'lpg' as const,
      ventilation: 'closed-ac' as const,
      existingPurifierCadrM3h: 180,
      outdoorPm25: 120,
    };

    expect(() => validateRoomInput({ ...baseValid, lengthFt: 0 })).toThrow(/length/i);
    expect(() => validateRoomInput({ ...baseValid, widthFt: 500 })).toThrow(/width/i);
    expect(() => validateRoomInput({ ...baseValid, heightFt: 2 })).toThrow(/height/i);
    expect(() =>
      validateRoomInput({ ...baseValid, existingPurifierCadrM3h: -50 }),
    ).toThrow(/cadr/i);
    expect(() => validateRoomInput({ ...baseValid, outdoorPm25: -5 })).toThrow(/pm2\.5/i);

    const rec = calculateRoomCadr(baseValid);
    expect(rec.sizing.areaSqFt).toBe(180);
    expect(rec.sizing.requiredCadrBaselineM3h).toBeGreaterThan(0);
    expect(rec.sizing.requiredCadrHighPollutionM3h).toBeGreaterThan(
      rec.sizing.requiredCadrBaselineM3h,
    );
    expect(rec.concentrationScenario).not.toBeNull();
    expect(rec.concentrationScenario?.isModelledScenario).toBe(true);
    expect(rec.concentrationScenario?.isSensorReading).toBe(false);
    expect(rec.concentrationScenario?.disclaimer).toMatch(/NOT a live indoor air-quality sensor/i);
  });

  it('omits indoor PM2.5 scenario rather than fabricating when outdoorPm25 is null', () => {
    const rec = calculateRoomCadr({
      roomName: 'Living Room',
      lengthFt: INDOOR_MODEL_BOUNDS.minHorizontalFt,
      widthFt: 10,
      heightFt: 10,
      cookingFuel: 'biomass-kerosene',
      ventilation: 'cross-ventilation',
      existingPurifierCadrM3h: 0,
      outdoorPm25: null,
    });
    expect(rec.sizing.volumeM3).toBeGreaterThan(0);
    expect(rec.sizing.purifierAdequacy).toBe('None Installed');
    expect(rec.concentrationScenario).toBeNull();
    expect(rec.scenarioUnavailableReason).toMatch(/unavailable/i);

    const tips = recommendIndoorInterventions(
      {
        roomName: 'Living Room',
        lengthFt: 12,
        widthFt: 10,
        heightFt: 10,
        cookingFuel: 'biomass-kerosene',
        ventilation: 'cross-ventilation',
        existingPurifierCadrM3h: 0,
        outdoorPm25: null,
      },
      '2:00 PM',
    );
    expect(tips.some((t) => t.id === 'clean-cooking-transition')).toBe(true);
  });
});

describe('Tier 1 — Commute Emissions, Particulate Exposure & What-If Comparison', () => {
  it('validates all documented emission factors and signed positive/negative What-If deltas', () => {
    expect(CO2_ACCOUNTING_BOUNDARY).toMatch(/operational|tailpipe/i);
    const allModes = Object.keys(DOCUMENTED_EMISSION_FACTORS) as TransportModeId[];
    expect(allModes.length).toBe(8);
    for (const mode of allModes) {
      expect(DOCUMENTED_EMISSION_FACTORS[mode].co2KgPerKm).toBeGreaterThanOrEqual(0);
      expect(calculateTripCo2Kg(mode, 10)).toBeGreaterThanOrEqual(0);
    }
    expect(DOCUMENTED_EMISSION_FACTORS['solo-petrol-car'].co2KgPerKm).toBe(0.168);
    expect(calculateTripCo2Kg('walking', 5)).toBe(0);
    expect(calculateTripCo2Kg('cycling', 5)).toBe(0);

    // Positive shift (Solo Petrol Car -> Metro) yields positive CO2 savings
    const positiveShift = simulateWhatIfCommute({
      distanceKmOneWay: 10,
      tripsPerWeek: 10,
      baselineMode: 'solo-petrol-car',
      targetMode: 'metro-rail',
      ambientPm25: 90,
    });
    expect(positiveShift.weeklyCo2SavedKg).toBeGreaterThan(0);
    expect(positiveShift.annualCo2SavedKg).toBeGreaterThan(0);

    // Reverse shift (Metro -> Solo Petrol Car) yields negative CO2 savings
    const reverseShift = simulateWhatIfCommute({
      distanceKmOneWay: 10,
      tripsPerWeek: 10,
      baselineMode: 'metro-rail',
      targetMode: 'solo-petrol-car',
      ambientPm25: 90,
    });
    expect(reverseShift.weeklyCo2SavedKg).toBeLessThan(0);
    expect(reverseShift.annualCo2SavedKg).toBeLessThan(0);

    // Custom assumption override changes exposure output deterministically
    const defaultRow = calculateCommuteRow('metro-rail', 10, 100);
    const customRow = calculateCommuteRow('metro-rail', 10, 100, {
      'metro-rail': {
        ...DEFAULT_COMMUTE_ASSUMPTIONS['metro-rail'],
        exposureMultiplier: 0.9,
      },
    });
    expect(customRow.inhaledPm25Ug).not.toBe(defaultRow.inhaledPm25Ug);
  });

  it('omits inhaled PM2.5 when ambient PM2.5 is null and rejects invalid trip distances', () => {
    const rows = compareAllCommuteModes(12, null);
    expect(rows.every((r) => r.inhaledPm25Ug === null && r.exposureLevel === 'Unavailable')).toBe(
      true,
    );
    expect(() => calculateCommuteRow('metro-rail', -5, 50)).toThrow(/distance/i);
    expect(() => calculateCommuteRow('metro-rail', Number.NaN, 50)).toThrow(/distance/i);
  });
});

describe('Tier 1 — Atmospheric Stagnation & Surface Inversion Indicator', () => {
  it('identifies High Stagnation under calm winds, high humidity, and wide diurnal cooling', () => {
    const weather: WeatherContext = {
      temperatureC: 11,
      humidityPct: 84,
      windSpeedKmh: 2.8,
      apparentTempC: 10,
    };
    const hourly = Array.from({ length: 24 }, (_, idx) => ({
      timeIso: `2026-11-27T${String(idx).padStart(2, '0')}:00`,
      hourLabel: `${idx}:00`,
      pm25: 180,
      pm10: 260,
      no2: 45,
      o3: 30,
      so2: 12,
      coUgM3: 900,
      estimatedAqi: 345,
      dominantPollutant: 'pm25' as const,
      category: 'Very Poor' as const,
      temperatureC: idx < 12 ? 9 : 23,
      humidityPct: 80,
      windSpeedKmh: 3.5,
    }));

    const assessment = assessAtmosphericStagnation(weather, hourly);
    expect(assessment.hasReliableMeteorology).toBe(true);
    expect(assessment.riskLevel).toBe('High Stagnation / Inversion Risk');
    expect(assessment.score).toBeGreaterThanOrEqual(65);
    expect(assessment.diurnalTempSwingC).toBe(14);
    expect(assessment.lowWindHoursNext24h).toBe(24);
  });

  it('returns Low Dispersion Risk under brisk winds and returns Insufficient Data when weather is missing', () => {
    const breezy = assessAtmosphericStagnation({
      temperatureC: 28,
      humidityPct: 45,
      windSpeedKmh: 18,
      apparentTempC: 28,
    });
    expect(breezy.riskLevel).toBe('Low Dispersion Risk');
    expect(breezy.score).toBeLessThan(35);

    const missing = assessAtmosphericStagnation({
      temperatureC: null,
      humidityPct: null,
      windSpeedKmh: null,
      apparentTempC: null,
    });
    expect(missing.riskLevel).toBe('Insufficient Data');
    expect(missing.score).toBeNull();
    expect(missing.hasReliableMeteorology).toBe(false);
  });
});
