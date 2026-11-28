import type {
  ModeAssumptionSpec,
  ModeEmissionSpec,
  TransportModeId,
} from '../types/commute';

/** Accounting boundary notice attached to every CO₂ calculation. */
export const CO2_ACCOUNTING_BOUNDARY =
  'Operational passenger-km estimate (direct tailpipe combustion for ICE/CNG vehicles; India grid-average electricity generation intensity for electric rail and e-2W). Excludes vehicle manufacturing, battery production, and road/rail infrastructure embodied emissions.';

/** Explicit input validation bounds for commute and mode-shift calculations. */
export const COMMUTE_MODEL_BOUNDS = Object.freeze({
  minDistanceKm: 0.1,
  maxDistanceKm: 500,
  minTripsPerWeek: 1,
  maxTripsPerWeek: 50,
  maxAmbientPm25: 2000,
  weeksPerMonth: 4.33,
  weeksPerYear: 52,
});

/** Inhaled PM2.5 dose classification thresholds per one-way trip (µg). */
export const INHALED_EXPOSURE_THRESHOLDS_UG = Object.freeze({
  LOWER_MAX: 18,
  MODERATE_MAX: 42,
});

/**
 * Documented operational emission factors (kg CO₂e / passenger-km).
 * Sources: India GHG Program Transport Emission Factors; CEA India grid average (~0.71 kg CO₂/kWh).
 */
export const DOCUMENTED_EMISSION_FACTORS: Readonly<
  Record<TransportModeId, ModeEmissionSpec>
> = Object.freeze({
  'metro-rail': Object.freeze({
    label: 'Metro / Suburban Rail',
    category: 'Shared Transit',
    co2KgPerKm: 0.028,
    factorReference:
      'Electric urban rail passenger-km operational grid-weighted average (~28 g CO₂/pkm).',
  }),
  'city-bus': Object.freeze({
    label: 'City Bus (CNG/Electric)',
    category: 'Shared Transit',
    co2KgPerKm: 0.055,
    factorReference:
      'Occupancy-averaged urban transit bus operational factor (~55 g CO₂/pkm).',
  }),
  walking: Object.freeze({
    label: 'Walking',
    category: 'Zero Tailpipe',
    co2KgPerKm: 0,
    factorReference: 'Zero operational tailpipe or grid emissions.',
  }),
  cycling: Object.freeze({
    label: 'Cycling',
    category: 'Zero Tailpipe',
    co2KgPerKm: 0,
    factorReference: 'Zero operational tailpipe or grid emissions.',
  }),
  'electric-two-wheeler': Object.freeze({
    label: 'Electric Two-Wheeler',
    category: 'Private Motor',
    co2KgPerKm: 0.024,
    factorReference: 'Grid-charged electric scooter operational average (~24 g CO₂/km).',
  }),
  'carpool-3': Object.freeze({
    label: 'Carpool (3 Passengers)',
    category: 'Shared Transit',
    co2KgPerKm: 0.056,
    factorReference:
      'Petrol car operational factor (168 g CO₂/km) allocated equally across 3 riders.',
  }),
  'auto-rickshaw': Object.freeze({
    label: 'Auto-Rickshaw (CNG)',
    category: 'Private Motor',
    co2KgPerKm: 0.088,
    factorReference:
      'CNG 3-wheeler operational average (~88 g CO₂/km, single passenger baseline).',
  }),
  'solo-petrol-car': Object.freeze({
    label: 'Solo Petrol Car',
    category: 'Private Motor',
    co2KgPerKm: 0.168,
    factorReference:
      'Single-occupant petrol passenger car operational tailpipe factor (~168 g CO₂/km).',
  }),
});

/** Ordered list of supported transport modes for deterministic iteration. */
export const TRANSPORT_MODE_ORDER: readonly TransportModeId[] = Object.freeze([
  'metro-rail',
  'city-bus',
  'walking',
  'cycling',
  'electric-two-wheeler',
  'carpool-3',
  'auto-rickshaw',
  'solo-petrol-car',
]);

/**
 * Default microenvironment speed (km/h), concentration multiplier (dimensionless),
 * and minute ventilation rate (m³/h) per transport mode.
 * Sources: Cepeda et al. (2017) Lancet Public Health; EPA Exposure Factors Handbook.
 */
export const DEFAULT_MODE_ASSUMPTIONS: Readonly<
  Record<TransportModeId, ModeAssumptionSpec>
> = Object.freeze({
  'metro-rail': Object.freeze({
    avgSpeedKmh: 34,
    exposureMultiplier: 0.48,
    ventilationM3PerHour: 0.55,
  }),
  'city-bus': Object.freeze({
    avgSpeedKmh: 18,
    exposureMultiplier: 1.05,
    ventilationM3PerHour: 0.55,
  }),
  walking: Object.freeze({
    avgSpeedKmh: 4.8,
    exposureMultiplier: 1.15,
    ventilationM3PerHour: 1.35,
  }),
  cycling: Object.freeze({
    avgSpeedKmh: 14,
    exposureMultiplier: 1.25,
    ventilationM3PerHour: 2.1,
  }),
  'electric-two-wheeler': Object.freeze({
    avgSpeedKmh: 24,
    exposureMultiplier: 1.35,
    ventilationM3PerHour: 0.65,
  }),
  'carpool-3': Object.freeze({
    avgSpeedKmh: 22,
    exposureMultiplier: 0.65,
    ventilationM3PerHour: 0.52,
  }),
  'auto-rickshaw': Object.freeze({
    avgSpeedKmh: 20,
    exposureMultiplier: 1.4,
    ventilationM3PerHour: 0.62,
  }),
  'solo-petrol-car': Object.freeze({
    avgSpeedKmh: 22,
    exposureMultiplier: 0.65,
    ventilationM3PerHour: 0.52,
  }),
});
