import { z } from 'zod';

/** Supported Indian CPCB National Air Quality Index pollutant identifiers. */
export const PollutantKeySchema = z.enum(['pm25', 'pm10', 'no2', 'so2', 'co', 'o3']);

/** Provenance classification of an air-quality observation or snapshot. */
export const DataSourceKindSchema = z.enum([
  'openaq-station',
  'openmeteo-model',
  'blended-station-model',
]);

/** Explicit regulatory vs. indicative CPCB classification basis. */
export const AqiClassificationBasisSchema = z.enum([
  'official-cpcb-measured',
  'indicative-modelled-estimate',
  'insufficient-data',
]);

/** Temporal averaging basis of an individual pollutant measurement. */
export const ObservationBasisSchema = z.enum([
  '24h-verified-average',
  '8h-verified-average',
  '1h-verified-average',
  'rolling-model-average',
  'hourly-model-point',
  'instantaneous-snapshot',
]);

/** Official six-tier Indian CPCB NAQI categories plus Insufficient Data. */
export const CpcbCategorySchema = z.enum([
  'Good',
  'Satisfactory',
  'Moderate',
  'Poor',
  'Very Poor',
  'Severe',
  'Insufficient Data',
]);

/** Geographic coordinates (WGS84 decimal degrees) and display metadata for a city. */
export const LocationPointSchema = z.object({
  id: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(100),
  region: z.string().trim().max(100),
  country: z.string().trim().max(80),
  lat: z.number().finite().min(-90).max(90),
  lon: z.number().finite().min(-180).max(180),
  timezone: z.string().trim().max(64).optional(),
});

/** Single pollutant concentration (µg/m³ or mg/m³) with provenance metadata. */
export const PollutantConcentrationSchema = z.object({
  key: PollutantKeySchema,
  label: z.string(),
  unit: z.enum(['µg/m³', 'mg/m³']),
  value: z.number().nullable(),
  cpcbRequiredAveragingPeriod: z.enum(['24h', '8h', '1h']),
  observationBasis: ObservationBasisSchema,
  observationCount: z.number().int().nonnegative().optional(),
  expectedObservationCount: z.number().int().positive().optional(),
  meetsCoverageRule: z.boolean(),
  isStale: z.boolean().optional(),
  source: DataSourceKindSchema,
  stationName: z.string().optional(),
  measuredAt: z.string().optional(),
});

/** Computed CPCB NAQI sub-index (0–500) for a single pollutant. */
export const PollutantSubIndexSchema = z.object({
  key: PollutantKeySchema,
  label: z.string(),
  concentration: z.number(),
  unit: z.enum(['µg/m³', 'mg/m³']),
  subIndex: z.number(),
  category: z.enum(['Good', 'Satisfactory', 'Moderate', 'Poor', 'Very Poor', 'Severe']),
  cpcbRequiredAveragingPeriod: z.enum(['24h', '8h', '1h']),
  observationBasis: ObservationBasisSchema,
  meetsCoverageRule: z.boolean(),
  exceedsSevereScaleCeiling: z.boolean(),
  source: DataSourceKindSchema,
});

/** Composite Indian CPCB NAQI evaluation with coverage and methodology disclosures. */
export const CpcbAqiResultSchema = z.object({
  aqi: z.number().nullable(),
  category: CpcbCategorySchema,
  classificationBasis: AqiClassificationBasisSchema,
  classificationLabel: z.string(),
  dominantPollutant: PollutantKeySchema.nullable(),
  dominantLabel: z.string().nullable(),
  subIndices: z.array(PollutantSubIndexSchema),
  meetsCpcbMinimumRule: z.boolean(),
  meetsOfficialObservationCoverage: z.boolean(),
  availableCount: z.number().int().nonnegative(),
  hasParticulateMatter: z.boolean(),
  severeScaleNote: z.string().nullable(),
  methodologyNote: z.string(),
  healthAdvisory: z.string(),
});

/** Single hourly forecast record with pollutant concentrations (µg/m³) and weather. */
export const HourlyAirQualityPointSchema = z.object({
  timeIso: z.string(),
  hourLabel: z.string(),
  pm25: z.number().nullable(),
  pm10: z.number().nullable(),
  no2: z.number().nullable(),
  o3: z.number().nullable(),
  so2: z.number().nullable(),
  coUgM3: z.number().nullable(),
  estimatedAqi: z.number().nullable(),
  dominantPollutant: PollutantKeySchema.nullable(),
  category: CpcbCategorySchema,
  temperatureC: z.number().nullable(),
  humidityPct: z.number().nullable(),
  windSpeedKmh: z.number().nullable(),
});

/** Current surface meteorological context (°C, % RH, km/h wind). */
export const WeatherContextSchema = z.object({
  temperatureC: z.number().nullable(),
  humidityPct: z.number().nullable(),
  windSpeedKmh: z.number().nullable(),
  apparentTempC: z.number().nullable(),
});

/** Complete air-quality and weather snapshot returned by `GET /api/air-quality`. */
export const AirQualitySnapshotSchema = z.object({
  location: LocationPointSchema,
  fetchedAtIso: z.string(),
  primarySource: DataSourceKindSchema,
  sourceLabel: z.string(),
  sourceLimitations: z.array(z.string()),
  staleDataWarnings: z.array(z.string()),
  stationDetails: z
    .object({
      provider: z.string(),
      stationName: z.string(),
      distanceKm: z.number().nullable(),
      lastUpdatedIso: z.string().nullable(),
      isStale: z.boolean(),
    })
    .nullable(),
  currentPollutants: z.array(PollutantConcentrationSchema),
  cpcb: CpcbAqiResultSchema,
  weather: WeatherContextSchema,
  hourlyForecast: z.array(HourlyAirQualityPointSchema),
  cacheStatus: z.enum(['hit', 'miss']),
});

/** Query contract for `GET /api/locations/search`. */
export const LocationSearchQuerySchema = z
  .object({
    q: z.string().trim().max(80).optional().default(''),
  })
  .strict();

/** Response contract for `GET /api/locations/search`. */
export const LocationSearchResponseSchema = z.object({
  results: z.array(LocationPointSchema),
  presets: z.array(LocationPointSchema),
});

/** Query contract for `GET /api/air-quality`. */
export const CoordinateQuerySchema = z
  .object({
    lat: z.coerce.number().finite().min(-90).max(90),
    lon: z.coerce.number().finite().min(-180).max(180),
    name: z.string().trim().min(1).max(100).optional(),
    region: z.string().trim().max(100).optional(),
    country: z.string().trim().max(80).optional(),
    refresh: z.enum(['0', '1', 'true', 'false']).optional(),
  })
  .strict();
