import type { CommuteComparisonRow, TransportModeId } from '../../types/vayu';

export const CO2_ACCOUNTING_BOUNDARY =
  'Operational passenger-km estimate (direct tailpipe combustion for ICE/CNG vehicles; India grid-average electricity generation intensity for electric rail and e-2W). Excludes vehicle manufacturing, battery production, and road/rail infrastructure embodied emissions.';

export const COMMUTE_MODEL_BOUNDS = {
  minDistanceKm: 0.1,
  maxDistanceKm: 500,
  minTripsPerWeek: 1,
  maxTripsPerWeek: 50,
  maxAmbientPm25: 2000,
} as const;

export interface ModeEmissionSpec {
  label: string;
  category: CommuteComparisonRow['category'];
  /** Documented operational CO2e factor in kg per passenger-km */
  co2KgPerKm: number;
  factorReference: string;
}

/**
 * Documented operational emission factors (kg CO2e / passenger-km), separated
 * from configurable speed, breathing-rate, and microenvironment exposure assumptions.
 */
export const DOCUMENTED_EMISSION_FACTORS: Record<TransportModeId, ModeEmissionSpec> = {
  'metro-rail': {
    label: 'Metro / Suburban Rail',
    category: 'Shared Transit',
    co2KgPerKm: 0.028,
    factorReference:
      'Electric urban rail passenger-km operational grid-weighted average (~28 g CO₂/pkm).',
  },
  'city-bus': {
    label: 'City Bus (CNG/Electric)',
    category: 'Shared Transit',
    co2KgPerKm: 0.055,
    factorReference:
      'Occupancy-averaged urban transit bus operational factor (~55 g CO₂/pkm).',
  },
  walking: {
    label: 'Walking',
    category: 'Zero Tailpipe',
    co2KgPerKm: 0,
    factorReference: 'Zero operational tailpipe or grid emissions.',
  },
  cycling: {
    label: 'Cycling',
    category: 'Zero Tailpipe',
    co2KgPerKm: 0,
    factorReference: 'Zero operational tailpipe or grid emissions.',
  },
  'electric-two-wheeler': {
    label: 'Electric Two-Wheeler',
    category: 'Private Motor',
    co2KgPerKm: 0.024,
    factorReference:
      'Grid-charged electric scooter operational average (~24 g CO₂/km).',
  },
  'carpool-3': {
    label: 'Carpool (3 Passengers)',
    category: 'Shared Transit',
    co2KgPerKm: 0.056,
    factorReference:
      'Petrol car operational factor (168 g CO₂/km) allocated equally across 3 riders.',
  },
  'auto-rickshaw': {
    label: 'Auto-Rickshaw (CNG)',
    category: 'Private Motor',
    co2KgPerKm: 0.088,
    factorReference:
      'CNG 3-wheeler operational average (~88 g CO₂/km, single passenger baseline).',
  },
  'solo-petrol-car': {
    label: 'Solo Petrol Car',
    category: 'Private Motor',
    co2KgPerKm: 0.168,
    factorReference:
      'Single-occupant petrol passenger car operational tailpipe factor (~168 g CO₂/km).',
  },
};

export const TRANSPORT_MODE_SPECS = DOCUMENTED_EMISSION_FACTORS;

export function validateCommuteDistance(distanceKm: number): void {
  if (
    !Number.isFinite(distanceKm) ||
    distanceKm < COMMUTE_MODEL_BOUNDS.minDistanceKm ||
    distanceKm > COMMUTE_MODEL_BOUNDS.maxDistanceKm
  ) {
    throw new Error(
      `Commute distance must be between ${COMMUTE_MODEL_BOUNDS.minDistanceKm} km and ${COMMUTE_MODEL_BOUNDS.maxDistanceKm} km.`,
    );
  }
}

export function calculateTripCo2Kg(
  modeId: TransportModeId,
  distanceKm: number,
): number {
  validateCommuteDistance(distanceKm);
  const spec = DOCUMENTED_EMISSION_FACTORS[modeId];
  return Math.round(distanceKm * spec.co2KgPerKm * 100) / 100;
}
