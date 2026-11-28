import type { CpcbCategory, PollutantKey } from './air';

/** Relative forecast exposure suitability tier (never a medical safety guarantee). */
export type ActivitySuitability =
  | 'Lower Forecast Exposure'
  | 'Moderate — Caution for Sensitive Groups'
  | 'Elevated — Limit Outdoor Exertion';

/** Contiguous forecast time window ranked by composite CPCB AQI. */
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

/** Multi-window 24-hour forecast exposure ranking and conflict analysis. */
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

/** Dispersion / stagnation risk classification from surface meteorology. */
export type StagnationRiskLevel =
  | 'Low Dispersion Risk'
  | 'Moderate Stagnation'
  | 'High Stagnation / Inversion Risk'
  | 'Insufficient Data';

/** Deterministic atmospheric stagnation and boundary-layer trapping assessment. */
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
