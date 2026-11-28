import type {
  AirQualitySnapshot,
  HourlyAirQualityPoint,
  LocationPoint,
  RoutineGenerationResponse,
} from '@vayu/shared';

/**
 * Builds a deterministic 24-hour forecast series starting at `startIso` for tests.
 *
 * @param count - Number of hourly entries (default 24).
 * @param startIso - UTC ISO timestamp for hour 0.
 * @returns Array of valid `HourlyAirQualityPoint` records.
 */
export function buildHourlyForecast(
  count = 24,
  startIso = '2026-11-28T06:00:00.000Z',
): HourlyAirQualityPoint[] {
  const startMs = Date.parse(startIso);
  return Array.from({ length: count }, (_, idx) => {
    const timeIso = new Date(startMs + idx * 3_600_000).toISOString();
    const hour = (6 + idx) % 24;
    const pm25 = idx >= 8 && idx <= 11 ? 58 : 140 + (idx % 4) * 15;
    const estimatedAqi = idx >= 8 && idx <= 11 ? 96 : 315 + (idx % 4) * 12;
    return {
      timeIso,
      hourLabel: `${String(hour).padStart(2, '0')}:00`,
      pm25,
      pm10: pm25 + 60,
      no2: 38,
      so2: 14,
      o3: 48,
      coUgM3: 1_200,
      estimatedAqi,
      dominantPollutant: 'pm25',
      category: estimatedAqi <= 100 ? 'Satisfactory' : 'Very Poor',
      windSpeedKmh: idx >= 8 && idx <= 11 ? 14 : 4,
      temperatureC: 16 + (idx % 10),
      humidityPct: 62,
    };
  });
}

/**
 * Creates a deterministic `AirQualitySnapshot` test fixture with optional overrides.
 *
 * @param overrides - Partial snapshot properties to merge.
 * @returns Complete `AirQualitySnapshot`.
 */
export function buildAirQualitySnapshot(
  overrides: Partial<AirQualitySnapshot> = {},
): AirQualitySnapshot {
  const location: LocationPoint = overrides.location ?? {
    id: 'delhi',
    name: 'New Delhi',
    region: 'Delhi NCR',
    country: 'India',
    lat: 28.6139,
    lon: 77.209,
    timezone: 'Asia/Kolkata',
  };
  const nowIso = new Date().toISOString();

  return {
    location,
    fetchedAtIso: nowIso,
    cacheStatus: 'miss',
    primarySource: 'openmeteo-model',
    sourceLabel: 'Open-Meteo CAMS Atmospheric Model',
    sourceLimitations: ['Grid-modelled concentration (~11 km resolution).'],
    staleDataWarnings: [],
    cpcb: {
      aqi: 315,
      category: 'Very Poor',
      classificationBasis: 'indicative-modelled-estimate',
      classificationLabel: 'Indicative CPCB-Breakpoint Estimate (Modelled)',
      dominantPollutant: 'pm25',
      dominantLabel: 'PM2.5',
      subIndices: [
        {
          key: 'pm25',
          label: 'PM2.5',
          concentration: 140,
          unit: 'µg/m³',
          subIndex: 315,
          category: 'Very Poor',
          cpcbRequiredAveragingPeriod: '24h',
          observationBasis: 'rolling-model-average',
          meetsCoverageRule: true,
          exceedsSevereScaleCeiling: false,
          source: 'openmeteo-model',
        },
        {
          key: 'pm10',
          label: 'PM10',
          concentration: 210,
          unit: 'µg/m³',
          subIndex: 173,
          category: 'Moderate',
          cpcbRequiredAveragingPeriod: '24h',
          observationBasis: 'rolling-model-average',
          meetsCoverageRule: true,
          exceedsSevereScaleCeiling: false,
          source: 'openmeteo-model',
        },
        {
          key: 'no2',
          label: 'NO₂',
          concentration: 42,
          unit: 'µg/m³',
          subIndex: 53,
          category: 'Satisfactory',
          cpcbRequiredAveragingPeriod: '24h',
          observationBasis: 'rolling-model-average',
          meetsCoverageRule: true,
          exceedsSevereScaleCeiling: false,
          source: 'openmeteo-model',
        },
      ],
      meetsCpcbMinimumRule: true,
      meetsOfficialObservationCoverage: false,
      availableCount: 3,
      hasParticulateMatter: true,
      severeScaleNote: null,
      methodologyNote: 'Computed via Indian CPCB breakpoints over modelled series.',
      healthAdvisory: 'Respiratory illness on prolonged exposure.',
    },
    currentPollutants: [
      {
        key: 'pm25',
        label: 'PM2.5',
        unit: 'µg/m³',
        value: 140,
        source: 'openmeteo-model',
        observationBasis: 'rolling-model-average',
        cpcbRequiredAveragingPeriod: '24h',
        observationCount: 24,
        expectedObservationCount: 24,
        meetsCoverageRule: true,
        measuredAt: nowIso,
        isStale: false,
      },
      {
        key: 'pm10',
        label: 'PM10',
        unit: 'µg/m³',
        value: 210,
        source: 'openmeteo-model',
        observationBasis: 'rolling-model-average',
        cpcbRequiredAveragingPeriod: '24h',
        observationCount: 24,
        expectedObservationCount: 24,
        meetsCoverageRule: true,
        measuredAt: nowIso,
        isStale: false,
      },
      {
        key: 'no2',
        label: 'NO₂',
        unit: 'µg/m³',
        value: 42,
        source: 'openmeteo-model',
        observationBasis: 'rolling-model-average',
        cpcbRequiredAveragingPeriod: '24h',
        observationCount: 24,
        expectedObservationCount: 24,
        meetsCoverageRule: true,
        measuredAt: nowIso,
        isStale: false,
      },
    ],
    weather: {
      temperatureC: 19,
      humidityPct: 68,
      windSpeedKmh: 5,
      apparentTempC: 18,
    },
    hourlyForecast: buildHourlyForecast(),
    stationDetails: null,
    ...overrides,
  };
}

/**
 * Creates a deterministic `RoutineGenerationResponse` fixture for routine tests.
 *
 * @param overrides - Partial response overrides.
 * @returns Valid `RoutineGenerationResponse`.
 */
export function buildRoutineResponse(
  overrides: Partial<RoutineGenerationResponse> = {},
): RoutineGenerationResponse {
  return {
    generationMode: 'deterministic-fallback',
    modelUsed: 'rule-based-v1',
    fallbackReason: 'Gemini API key unavailable; using deterministic fallback.',
    groundedFacts: {
      locationName: 'New Delhi',
      aqi: 315,
      category: 'Very Poor',
      classificationBasis: 'indicative-modelled-estimate',
      classificationLabel: 'Indicative CPCB-Breakpoint Estimate (Modelled)',
      dominantPollutant: 'PM2.5',
      ambientPm25Available: true,
      bestWindowLabel: '14:00 – 16:00',
      hasLowerExposureOutdoorWindow: true,
      exposureReductionPct: 55,
      sourceLabel: 'Open-Meteo CAMS Atmospheric Model',
      fetchedAtIso: new Date().toISOString(),
      dataFreshnessNote: 'Fetched just now',
    },
    plan: {
      headline: 'Shift outdoor movement to 14:00–16:00 and run HEPA filtration indoors',
      language: 'en',
      cautionNotice:
        'Informational environmental guidance only — not a substitute for medical advice.',
      indoorPriorityTip: 'Run HEPA filtration continuously at >= 4 ACH.',
      commutePriorityTip: 'Prefer enclosed metro rail over open two-wheelers.',
      whyThisWhyNowCards: [
        {
          id: 'card-1',
          actionTitle: 'Schedule brief errands during 14:00–16:00',
          priority: 'High',
          whyThis: 'PM2.5 is currently Very Poor (AQI 315).',
          whyNow: 'Afternoon dispersion lowers forecast AQI to 96.',
          whatIsImpact: 'Reduces modelled outdoor PM2.5 dose by ~55%.',
          householdFit: 'Tailored to general-adult household profile.',
          assumptions: 'Assumes forecast wind speeds hold through afternoon.',
          confidenceLevel: 'Moderate',
          evidenceBasis: 'Open-Meteo CAMS 24h forecast + CPCB breakpoints.',
          limitations: 'Grid-level forecast cannot detect localized roadway plumes.',
        },
      ],
      scheduleSlots: [
        {
          timeWindow: '14:00 – 16:00',
          activity: 'Short outdoor errands',
          indoorOutdoor: 'Outdoor',
          guidance: 'Use lower-traffic side streets when walking.',
          exposureNote: 'Forecast AQI ~96 (Satisfactory)',
        },
      ],
    },
    ...overrides,
  };
}
