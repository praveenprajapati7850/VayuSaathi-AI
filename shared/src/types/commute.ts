/** Urban Indian transit and active-mobility mode identifiers. */
export type TransportModeId =
  | 'metro-rail'
  | 'city-bus'
  | 'walking'
  | 'cycling'
  | 'electric-two-wheeler'
  | 'carpool-3'
  | 'auto-rickshaw'
  | 'solo-petrol-car';

/** Physical assumptions for a single commute mode (speed in km/h, ventilation in m³/h). */
export interface ModeAssumptionSpec {
  avgSpeedKmh: number;
  exposureMultiplier: number;
  ventilationM3PerHour: number;
}

/** Documented operational CO₂e emission specification for a transport mode. */
export interface ModeEmissionSpec {
  label: string;
  category: 'Zero Tailpipe' | 'Shared Transit' | 'Private Motor';
  /** Operational CO₂e factor in kg per passenger-km. */
  co2KgPerKm: number;
  factorReference: string;
}

/** Modeled per-trip CO₂ emissions (kg) and inhaled PM2.5 dose (µg) comparison row. */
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

/** Inputs for a baseline-to-target commute mode-shift simulation. */
export interface WhatIfScenarioInput {
  distanceKmOneWay: number;
  tripsPerWeek: number;
  baselineMode: TransportModeId;
  targetMode: TransportModeId;
  ambientPm25: number | null;
}

/** Quantified weekly/monthly/annual CO₂ (kg) and inhaled PM2.5 (µg) trade-off results. */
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
