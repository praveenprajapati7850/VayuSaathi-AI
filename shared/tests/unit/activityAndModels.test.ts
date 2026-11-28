import { describe, expect, it } from 'vitest';
import {
  analyzeForecastActivityWindows,
  assessAtmosphericStagnation,
  calculateCadrRecommendation,
  calculateDeterministicCadrSizing,
  calculateIndoorConcentrationScenario,
  calculateModeCommuteMetrics,
  calculateTripCo2Kg,
  compareAllCommuteModes,
  simulateWhatIfModeShift,
  type HourlyAirQualityPoint,
} from '../../src';

function makeHourlyPoint(
  offsetMinutes: number,
  overrides: Partial<HourlyAirQualityPoint> = {},
): HourlyAirQualityPoint {
  const baseMs = Date.parse('2026-11-28T00:00:00Z') + offsetMinutes * 60_000;
  const iso = new Date(baseMs).toISOString();
  const hour = String(new Date(baseMs).getUTCHours()).padStart(2, '0');
  const min = String(new Date(baseMs).getUTCMinutes()).padStart(2, '0');
  return {
    timeIso: iso,
    hourLabel: `${hour}:${min}`,
    pm25: 55,
    pm10: 90,
    no2: 30,
    o3: 40,
    so2: 12,
    coUgM3: 600,
    estimatedAqi: 92,
    dominantPollutant: 'pm25',
    category: 'Satisfactory',
    temperatureC: 22,
    windSpeedKmh: 10,
    humidityPct: 50,
    ...overrides,
  };
}

describe('Forecast Activity Windows (Two-Pointer Sliding Window & Data Integrity)', () => {
  it('ranks contiguous lower-exposure windows and computes reduction vs peak window', () => {
    const forecast: HourlyAirQualityPoint[] = [];
    for (let h = 0; h < 24; h++) {
      const aqi = h >= 13 && h <= 15 ? 70 : h >= 20 ? 280 : 140;
      forecast.push(makeHourlyPoint(h * 60, { estimatedAqi: aqi, pm25: aqi * 0.5 }));
    }

    const general = analyzeForecastActivityWindows(forecast, { windowSizeHours: 2 });
    expect(general.hasLowerExposureOutdoorWindow).toBe(true);
    expect(general.bestWindow?.startLabel).toBe('13:00');
    expect(general.bestWindow?.avgAqi).toBe(70);
    expect(general.worstWindow?.avgAqi).toBe(280);
    expect(general.bestWindow?.exposureReductionVsWorstPct).toBe(75);
    expect(general.cleanestHourLabel).toBe('13:00');
    expect(general.peakHourLabel).toBe('20:00');
    expect(general.medicalSafetyDisclaimer).toContain(
      'does not guarantee medical safety',
    );

    // Sensitive households apply stricter threshold (AQI 100)
    const elevated = forecast.map((p, idx) =>
      makeHourlyPoint(idx * 60, {
        estimatedAqi: Math.max(130, p.estimatedAqi ?? 130),
        pm25: p.pm25,
      }),
    );
    const sensitive = analyzeForecastActivityWindows(elevated, {
      sensitivityGroups: ['children', 'asthma-respiratory'],
    });
    expect(sensitive.sensitivityAdjusted).toBe(true);
    expect(sensitive.appliedAqiThreshold).toBe(100);
    expect(sensitive.hasLowerExposureOutdoorWindow).toBe(false);
    expect(sensitive.summaryReason).toContain('exceed the household caution threshold');
  });

  it('never bridges missing hours or timestamp gaps, handles duplicates, unsorted inputs, O3 conflict, and non-hourly intervals', () => {
    // Missing hours, duplicate timestamps, invalid timestamp, out-of-order input, O3 dominant, null estimatedAqi fallback
    const mixed: HourlyAirQualityPoint[] = [
      makeHourlyPoint(180, {
        estimatedAqi: null,
        pm25: null,
        pm10: null,
        no2: null,
        so2: null,
        coUgM3: 1500,
        o3: 110,
        dominantPollutant: null,
      }),
      makeHourlyPoint(0, { estimatedAqi: 120, pm25: 65, dominantPollutant: 'o3' }),
      makeHourlyPoint(0, { estimatedAqi: 120, pm25: 65, dominantPollutant: 'o3' }),
      makeHourlyPoint(60, { estimatedAqi: 125, pm25: null, dominantPollutant: 'o3' }),
      makeHourlyPoint(120, {
        estimatedAqi: null,
        pm25: null,
        pm10: null,
        no2: null,
        o3: null,
        so2: null,
        coUgM3: null,
      }),
      makeHourlyPoint(240, { estimatedAqi: 210, pm25: 95, dominantPollutant: 'pm25' }),
      makeHourlyPoint(480, { estimatedAqi: 260, pm25: 110, dominantPollutant: 'pm25' }),
      { ...makeHourlyPoint(300), timeIso: 'not-a-date' },
    ];

    const res = analyzeForecastActivityWindows(mixed, { windowSizeHours: 2 });
    expect(res.dataQualityWarnings.some((w) => w.includes('invalid timestamps'))).toBe(
      true,
    );
    expect(res.dataQualityWarnings.some((w) => w.includes('duplicate'))).toBe(true);
    expect(
      res.dataQualityWarnings.some((w) => w.includes('lacked valid pollutant')),
    ).toBe(true);
    expect(res.dataQualityWarnings.some((w) => w.includes('timestamp gap'))).toBe(true);
    expect(res.pollutantConflictNote).toContain('O₃');

    // Non-hourly 30-minute resolution
    const halfHourly = [0, 30, 60, 90].map((m) =>
      makeHourlyPoint(m, { estimatedAqi: 0, pm25: 0 }),
    );
    const nonHourlyRes = analyzeForecastActivityWindows(halfHourly, {
      windowSizeHours: 2,
    });
    expect(nonHourlyRes.detectedResolutionMinutes).toBe(30);
    expect(nonHourlyRes.bestWindow?.exposureReductionVsWorstPct).toBe(0);

    // Insufficient points & all-null pollutants
    expect(
      analyzeForecastActivityWindows([], { windowSizeHours: 2 }).bestWindow,
    ).toBeNull();
    expect(
      analyzeForecastActivityWindows([makeHourlyPoint(0)], { windowSizeHours: 2 })
        .bestWindow,
    ).toBeNull();
    const allNull = [0, 60, 120].map((m) =>
      makeHourlyPoint(m, {
        estimatedAqi: null,
        pm25: null,
        pm10: null,
        no2: null,
        o3: null,
        so2: null,
        coUgM3: null,
      }),
    );
    expect(
      analyzeForecastActivityWindows(allNull, { windowSizeHours: 2 }).bestWindow,
    ).toBeNull();

    // Multi-hour window exercises decrementDominant count > 1 branch
    const fiveHours = [0, 60, 120, 180, 240].map((m, idx) =>
      makeHourlyPoint(m, {
        estimatedAqi: 80 + idx * 40,
        dominantPollutant: idx < 3 ? 'pm25' : null,
      }),
    );
    const threeStep = analyzeForecastActivityWindows(fiveHours, { windowSizeHours: 3 });
    expect(threeStep.allWindows.length).toBe(3);

    // Single-point window with windowSize=1 hits default resolution fallback, null pm25, and null dominant
    const singlePoint = analyzeForecastActivityWindows(
      [makeHourlyPoint(0, { estimatedAqi: 85, pm25: null, dominantPollutant: null })],
      { windowSizeHours: 1 },
    );
    expect(singlePoint.detectedResolutionMinutes).toBeNull();
    expect(singlePoint.bestWindow?.avgAqi).toBe(85);
    expect(singlePoint.bestWindow?.avgPm25).toBeNull();
  });
});

describe('Commute Emissions, Particulate Exposure & What-If Simulator', () => {
  it('computes CO2, modelled inhaled PM2.5, all-mode sorting, and What-If mode shifts', () => {
    expect(calculateTripCo2Kg('walking', 5)).toBe(0);
    expect(calculateTripCo2Kg('solo-petrol-car', 10)).toBeGreaterThan(1);
    expect(() => calculateTripCo2Kg('metro-rail', 0)).toThrow(RangeError);
    expect(() => calculateTripCo2Kg('metro-rail', 600)).toThrow(RangeError);
    expect(() => calculateTripCo2Kg('metro-rail', Number.NaN)).toThrow(RangeError);

    const low = calculateModeCommuteMetrics('metro-rail', 10, 15);
    expect(low.exposureLevel).toBe('Lower');
    const mod = calculateModeCommuteMetrics('auto-rickshaw', 10, 80);
    expect(mod.exposureLevel).toBe('Moderate');
    const high = calculateModeCommuteMetrics('cycling', 10, 150);
    expect(high.exposureLevel).toBe('Elevated');
    const missing = calculateModeCommuteMetrics('metro-rail', 10, null, {
      avgSpeedKmh: 30,
      exposureMultiplier: 0.7,
      ventilationM3PerHour: 0.8,
    });
    expect(missing.inhaledPm25Ug).toBeNull();
    expect(missing.exposureLevel).toBe('Unavailable');
    expect(() => calculateModeCommuteMetrics('metro-rail', 10, -1)).toThrow(RangeError);
    expect(() => calculateModeCommuteMetrics('metro-rail', 10, 3000)).toThrow(RangeError);

    const allWithPm = compareAllCommuteModes(10, 90);
    expect(allWithPm).toHaveLength(8);
    expect(allWithPm[0]?.co2Kg).toBe(0);

    const allNoPm = compareAllCommuteModes(10, null);
    expect(allNoPm).toHaveLength(8);

    const shift = simulateWhatIfModeShift({
      distanceKmOneWay: 10,
      tripsPerWeek: 10,
      baselineMode: 'solo-petrol-car',
      targetMode: 'metro-rail',
      ambientPm25: 100,
    });
    expect(shift.weeklyCo2SavedKg).toBeGreaterThan(0);
    expect(shift.annualCo2SavedKg).toBeGreaterThan(shift.monthlyCo2SavedKg);
    expect(shift.inhaledExposureChangePct).not.toBeNull();

    const zeroPmShift = simulateWhatIfModeShift({
      distanceKmOneWay: 10,
      tripsPerWeek: 10,
      baselineMode: 'solo-petrol-car',
      targetMode: 'metro-rail',
      ambientPm25: 0,
    });
    expect(zeroPmShift.inhaledExposureChangePct).toBe(0);

    const nullPmShift = simulateWhatIfModeShift({
      distanceKmOneWay: 10,
      tripsPerWeek: 10,
      baselineMode: 'solo-petrol-car',
      targetMode: 'metro-rail',
      ambientPm25: null,
    });
    expect(nullPmShift.weeklyInhaledPm25DeltaUg).toBeNull();
    expect(nullPmShift.exposureUnavailableReason).toContain(
      'Ambient PM2.5 is unavailable',
    );

    expect(() =>
      simulateWhatIfModeShift({
        distanceKmOneWay: 10,
        tripsPerWeek: 0,
        baselineMode: 'solo-petrol-car',
        targetMode: 'metro-rail',
        ambientPm25: 50,
      }),
    ).toThrow(RangeError);
  });
});

describe('Indoor Air CADR Sizing & Steady-State Scenario', () => {
  it('validates physical bounds and computes deterministic CADR sizing and scenario models', () => {
    const baseRoom = {
      roomName: 'Living Room',
      lengthFt: 14,
      widthFt: 12,
      heightFt: 10,
      existingPurifierCadrM3h: 0,
      ventilation: 'closed-ac' as const,
      cookingFuel: 'lpg' as const,
      outdoorPm25: 160,
    };

    const noneRec = calculateCadrRecommendation(baseRoom);
    expect(noneRec.sizing.purifierAdequacy).toBe('None Installed');
    expect(noneRec.concentrationScenario?.isModelledScenario).toBe(true);
    expect(
      noneRec.concentrationScenario?.estimatedWithRecommendedPurifierPm25,
    ).toBeLessThan(noneRec.concentrationScenario?.estimatedIndoorPm25 ?? 0);

    const undersized = calculateDeterministicCadrSizing({
      ...baseRoom,
      existingPurifierCadrM3h: 80,
    });
    expect(undersized.purifierAdequacy).toBe('Undersized');

    const adequate = calculateDeterministicCadrSizing({
      ...baseRoom,
      existingPurifierCadrM3h: 400,
    });
    expect(adequate.purifierAdequacy).toBe('Adequate');

    // Missing outdoor PM2.5 returns null scenario while retaining CADR sizing
    const noOutdoor = calculateCadrRecommendation({ ...baseRoom, outdoorPm25: null });
    expect(noOutdoor.concentrationScenario).toBeNull();
    expect(noOutdoor.scenarioUnavailableReason).toContain('Outdoor PM2.5 is unavailable');
    expect(
      calculateIndoorConcentrationScenario({ ...baseRoom, outdoorPm25: -5 }, adequate),
    ).toBeNull();

    // Bounds validation
    expect(() => calculateDeterministicCadrSizing({ ...baseRoom, lengthFt: 1 })).toThrow(
      RangeError,
    );
    expect(() => calculateDeterministicCadrSizing({ ...baseRoom, widthFt: 200 })).toThrow(
      RangeError,
    );
    expect(() => calculateDeterministicCadrSizing({ ...baseRoom, heightFt: 2 })).toThrow(
      RangeError,
    );
    expect(() =>
      calculateDeterministicCadrSizing({ ...baseRoom, existingPurifierCadrM3h: -10 }),
    ).toThrow(RangeError);
  });
});

describe('Atmospheric Stagnation Assessment', () => {
  it('classifies High, Moderate, Low, and Insufficient meteorology accurately', () => {
    const insufficient = assessAtmosphericStagnation(
      { temperatureC: 20, humidityPct: 60, windSpeedKmh: null, apparentTempC: null },
      [],
    );
    expect(insufficient.riskLevel).toBe('Insufficient Data');
    expect(insufficient.score).toBeNull();

    const calmHours = Array.from({ length: 14 }, (_, i) =>
      makeHourlyPoint(i * 60, {
        temperatureC: i % 2 === 0 ? 10 : 25,
        windSpeedKmh: 3,
      }),
    );
    const high = assessAtmosphericStagnation(
      { temperatureC: 14, humidityPct: 82, windSpeedKmh: 3, apparentTempC: 13 },
      calmHours,
    );
    expect(high.riskLevel).toBe('High Stagnation / Inversion Risk');
    expect(high.score).toBeGreaterThanOrEqual(65);

    const moderate = assessAtmosphericStagnation(
      { temperatureC: 24, humidityPct: 65, windSpeedKmh: 7, apparentTempC: 25 },
      [makeHourlyPoint(0, { temperatureC: 24, windSpeedKmh: 8 })],
    );
    expect(moderate.riskLevel).toBe('Moderate Stagnation');

    const moderateWind = assessAtmosphericStagnation(
      { temperatureC: 28, humidityPct: 45, windSpeedKmh: 11, apparentTempC: 28 },
      [makeHourlyPoint(0, { temperatureC: null, windSpeedKmh: null })],
    );
    expect(moderateWind.riskLevel).toBe('Low Dispersion Risk');

    const breezy = assessAtmosphericStagnation(
      { temperatureC: 30, humidityPct: null, windSpeedKmh: 20, apparentTempC: null },
      [],
    );
    expect(breezy.riskLevel).toBe('Low Dispersion Risk');
    expect(breezy.score).toBe(0);
  });
});
