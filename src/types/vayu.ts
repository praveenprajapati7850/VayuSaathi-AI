import { z } from 'zod';

export const PollutantKeySchema = z.enum(['pm25', 'pm10', 'no2', 'so2', 'co', 'o3']);
export type PollutantKey = z.infer<typeof PollutantKeySchema>;

export const DataSourceKindSchema = z.enum([
  'openaq-station',
  'openmeteo-model',
  'blended-station-model',
]);
export type DataSourceKind = z.infer<typeof DataSourceKindSchema>;

export const AqiClassificationBasisSchema = z.enum([
  'official-cpcb-measured',
  'indicative-modelled-estimate',
  'insufficient-data',
]);
export type AqiClassificationBasis = z.infer<typeof AqiClassificationBasisSchema>;

export const ObservationBasisSchema = z.enum([
  '24h-verified-average',
  '8h-verified-average',
  '1h-verified-average',
  'rolling-model-average',
  'hourly-model-point',
  'instantaneous-snapshot',
]);
export type ObservationBasis = z.infer<typeof ObservationBasisSchema>;

export const CpcbCategorySchema = z.enum([
  'Good',
  'Satisfactory',
  'Moderate',
  'Poor',
  'Very Poor',
  'Severe',
  'Insufficient Data',
]);
export type CpcbCategory = z.infer<typeof CpcbCategorySchema>;

export const LocationPointSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  region: z.string(),
  country: z.string(),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  timezone: z.string().optional(),
});
export type LocationPoint = z.infer<typeof LocationPointSchema>;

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
export type PollutantConcentration = z.infer<typeof PollutantConcentrationSchema>;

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
export type PollutantSubIndex = z.infer<typeof PollutantSubIndexSchema>;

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
export type CpcbAqiResult = z.infer<typeof CpcbAqiResultSchema>;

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
export type HourlyAirQualityPoint = z.infer<typeof HourlyAirQualityPointSchema>;

export const WeatherContextSchema = z.object({
  temperatureC: z.number().nullable(),
  humidityPct: z.number().nullable(),
  windSpeedKmh: z.number().nullable(),
  apparentTempC: z.number().nullable(),
});
export type WeatherContext = z.infer<typeof WeatherContextSchema>;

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
export type AirQualitySnapshot = z.infer<typeof AirQualitySnapshotSchema>;

export type ActivitySuitability =
  | 'Lower Forecast Exposure'
  | 'Moderate — Caution for Sensitive Groups'
  | 'Elevated — Limit Outdoor Exertion';

export interface ActivityWindow {
  startIso: string;
  endIso: string;
  startLabel: string;
  endLabel: string;
  durationHours: number;
  avgPm25: number | null;
  avgAqi: number;
  dominantPollutants: PollutantKey[];
  category: CpcbCategory;
  suitability: ActivitySuitability;
  exposureReductionVsWorstPct: number | null;
}

export interface ActivityWindowAnalysis {
  hasLowerExposureOutdoorWindow: boolean;
  appliedAqiThreshold: number;
  sensitivityAdjusted: boolean;
  bestWindow: ActivityWindow | null;
  worstWindow: ActivityWindow | null;
  allWindows: ActivityWindow[];
  peakHourLabel: string | null;
  cleanestHourLabel: string | null;
  detectedResolutionMinutes: number | null;
  dataQualityWarnings: string[];
  pollutantConflictNote: string | null;
  medicalSafetyDisclaimer: string;
  summaryReason: string;
}

export type CookingFuelType = 'lpg' | 'induction' | 'biomass-kerosene';
export type VentilationHabit = 'closed-ac' | 'cross-ventilation' | 'exhaust-only';

export interface RoomInput {
  roomName: string;
  lengthFt: number;
  widthFt: number;
  heightFt: number;
  cookingFuel: CookingFuelType;
  ventilation: VentilationHabit;
  existingPurifierCadrM3h: number;
  outdoorPm25: number | null;
}

export interface CadrSizingResult {
  areaSqFt: number;
  volumeFt3: number;
  volumeM3: number;
  targetAchBaseline: number;
  targetAchHighPollution: number;
  requiredCadrBaselineM3h: number;
  requiredCadrHighPollutionM3h: number;
  currentAch: number;
  purifierAdequacy: 'Adequate' | 'Undersized' | 'None Installed';
}

export interface IndoorConcentrationScenario {
  isModelledScenario: true;
  isSensorReading: false;
  outdoorReferencePm25: number;
  infiltrationFactorUsed: number;
  cookingContributionPm25: number;
  naturalRemovalRatePerHour: number;
  estimatedIndoorPm25: number;
  estimatedWithRecommendedPurifierPm25: number;
  disclaimer: string;
}

export interface CadrRecommendation {
  sizing: CadrSizingResult;
  concentrationScenario: IndoorConcentrationScenario | null;
  scenarioUnavailableReason: string | null;
  assumptions: string[];
}

export interface IndoorIntervention {
  id: string;
  title: string;
  costTier: 'Zero Cost' | 'Low Cost' | 'Moderate Cost';
  expectedImpact: string;
  whyItWorks: string;
  timingNote: string;
}

export type TransportModeId =
  | 'metro-rail'
  | 'city-bus'
  | 'walking'
  | 'cycling'
  | 'electric-two-wheeler'
  | 'carpool-3'
  | 'auto-rickshaw'
  | 'solo-petrol-car';

export interface ModeAssumptionSpec {
  avgSpeedKmh: number;
  exposureMultiplier: number;
  ventilationM3PerHour: number;
}

export interface CommuteComparisonRow {
  modeId: TransportModeId;
  label: string;
  category: 'Zero Tailpipe' | 'Shared Transit' | 'Private Motor';
  distanceKm: number;
  durationMinutes: number;
  co2Kg: number;
  co2AccountingBoundary: string;
  inhaledPm25Ug: number | null;
  exposureLevel: 'Lower' | 'Moderate' | 'Elevated' | 'Unavailable';
  exposureBasis: 'modelled-microenvironment-estimate' | 'ambient-data-unavailable';
  isRouteMeasurement: false;
  assumptionsNote: string;
}

export interface WhatIfScenarioInput {
  distanceKmOneWay: number;
  tripsPerWeek: number;
  baselineMode: TransportModeId;
  targetMode: TransportModeId;
  ambientPm25: number | null;
}

export interface WhatIfScenarioResult {
  weeklyCo2SavedKg: number;
  monthlyCo2SavedKg: number;
  annualCo2SavedKg: number;
  weeklyInhaledPm25DeltaUg: number | null;
  inhaledExposureChangePct: number | null;
  weeklyTimeDeltaMinutes: number;
  baselineRow: CommuteComparisonRow;
  targetRow: CommuteComparisonRow;
  co2AccountingBoundary: string;
  exposureUnavailableReason: string | null;
  assumptions: string[];
}

export type SensitivityGroup =
  | 'general-adult'
  | 'children'
  | 'seniors'
  | 'asthma-respiratory'
  | 'outdoor-runner'
  | 'remote-worker';

export type SupportedLanguage = 'en' | 'hi' | 'mr' | 'ta' | 'bn';

export const HouseholdProfileSchema = z
  .object({
    sensitivityGroups: z
      .array(
        z.enum([
          'general-adult',
          'children',
          'seniors',
          'asthma-respiratory',
          'outdoor-runner',
          'remote-worker',
        ]),
      )
      .min(1)
      .max(6),
    commuteMode: z.enum([
      'metro-rail',
      'city-bus',
      'walking',
      'cycling',
      'electric-two-wheeler',
      'carpool-3',
      'auto-rickshaw',
      'solo-petrol-car',
    ]),
    commuteDistanceKm: z.number().finite().min(0.5).max(120),
    preferredOutdoorWindow: z.enum(['early-morning', 'midday', 'evening']),
    cookingFuel: z.enum(['lpg', 'induction', 'biomass-kerosene']),
    hasPurifier: z.boolean(),
    language: z.enum(['en', 'hi', 'mr', 'ta', 'bn']),
    customContext: z.string().max(200).optional(),
  })
  .strict();

export type HouseholdProfile = z.infer<typeof HouseholdProfileSchema>;

export const ConfidenceLevelSchema = z.enum(['High', 'Moderate', 'Low']);
export type ConfidenceLevel = z.infer<typeof ConfidenceLevelSchema>;

export const WhyThisWhyNowSchema = z.object({
  id: z.string().min(1),
  actionTitle: z.string().min(1),
  whyThis: z.string().min(1),
  whyNow: z.string().min(1),
  whatIsImpact: z.string().min(1),
  evidenceBasis: z.string().min(1),
  householdFit: z.string().min(1),
  assumptions: z.string().min(1),
  confidenceLevel: ConfidenceLevelSchema,
  limitations: z.string().min(1),
  priority: z.enum(['High', 'Medium', 'Low']),
});

export type WhyThisWhyNowItem = z.infer<typeof WhyThisWhyNowSchema>;

export const RoutineScheduleSlotSchema = z.object({
  timeWindow: z.string().min(1),
  activity: z.string().min(1),
  guidance: z.string().min(1),
  exposureNote: z.string().min(1),
  indoorOutdoor: z.enum(['Indoor', 'Outdoor', 'Transit']),
});

export type RoutineScheduleSlot = z.infer<typeof RoutineScheduleSlotSchema>;

export const PersonalizedPlanSchema = z.object({
  headline: z.string().min(1),
  language: z.enum(['en', 'hi', 'mr', 'ta', 'bn']),
  cautionNotice: z.string().min(1),
  whyThisWhyNowCards: z.array(WhyThisWhyNowSchema).min(2).max(4),
  scheduleSlots: z.array(RoutineScheduleSlotSchema).min(3).max(6),
  indoorPriorityTip: z.string().min(1),
  commutePriorityTip: z.string().min(1),
});

export type PersonalizedPlanResult = z.infer<typeof PersonalizedPlanSchema>;

export const RoutineGenerationResponseSchema = z.object({
  plan: PersonalizedPlanSchema,
  generationMode: z.enum(['gemini-structured', 'deterministic-fallback']),
  modelUsed: z.string().nullable(),
  fallbackReason: z.string().optional(),
  groundedFacts: z.object({
    locationName: z.string(),
    aqi: z.number().nullable(),
    category: CpcbCategorySchema,
    classificationBasis: AqiClassificationBasisSchema,
    classificationLabel: z.string(),
    sourceLabel: z.string(),
    fetchedAtIso: z.string(),
    dataFreshnessNote: z.string(),
    dominantPollutant: z.string().nullable(),
    ambientPm25Available: z.boolean(),
    bestWindowLabel: z.string().nullable(),
    hasLowerExposureOutdoorWindow: z.boolean(),
    exposureReductionPct: z.number().nullable(),
  }),
});

export type RoutineGenerationResponse = z.infer<typeof RoutineGenerationResponseSchema>;

export const PledgeCategorySchema = z.enum([
  'Commute',
  'Indoor Air',
  'Household Energy',
  'Community',
]);
export type PledgeCategory = z.infer<typeof PledgeCategorySchema>;

export const HouseholdPledgeSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().trim().min(5).max(160),
  category: PledgeCategorySchema,
  estimatedCo2Impact: z.string().max(240),
  completed: z.boolean(),
  updatedAtIso: z.string().max(64),
});
export type HouseholdPledge = z.infer<typeof HouseholdPledgeSchema>;

export type NavTabId =
  | 'dashboard'
  | 'planner'
  | 'indoor'
  | 'commute'
  | 'simulator'
  | 'community';

export type StagnationRiskLevel =
  | 'Low Dispersion Risk'
  | 'Moderate Stagnation'
  | 'High Stagnation / Inversion Risk'
  | 'Insufficient Data';

export interface AtmosphericStagnationAssessment {
  riskLevel: StagnationRiskLevel;
  score: number | null;
  hasReliableMeteorology: boolean;
  windSpeedKmh: number | null;
  humidityPct: number | null;
  temperatureC: number | null;
  diurnalTempSwingC: number | null;
  lowWindHoursNext24h: number | null;
  drivers: string[];
  summary: string;
  methodologyNote: string;
}
