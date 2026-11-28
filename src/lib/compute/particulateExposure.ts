import type {
  CommuteComparisonRow,
  ModeAssumptionSpec,
  TransportModeId,
} from '../../types/vayu';
import {
  calculateTripCo2Kg,
  CO2_ACCOUNTING_BOUNDARY,
  COMMUTE_MODEL_BOUNDS,
  DOCUMENTED_EMISSION_FACTORS,
  validateCommuteDistance,
} from './commuteEmissions';

/**
 * Configurable modelling assumptions for urban travel speed, microenvironment PM2.5 ratio
 * relative to regional ambient background, and minute ventilation rate (m³/h).
 * These are NOT live route or curbside measurements.
 */
export const DEFAULT_COMMUTE_ASSUMPTIONS: Record<TransportModeId, ModeAssumptionSpec> = {
  'metro-rail': { avgSpeedKmh: 32, exposureMultiplier: 0.65, ventilationM3PerHour: 0.6 },
  'city-bus': { avgSpeedKmh: 18, exposureMultiplier: 1.05, ventilationM3PerHour: 0.6 },
  walking: { avgSpeedKmh: 4.8, exposureMultiplier: 1.15, ventilationM3PerHour: 1.35 },
  cycling: { avgSpeedKmh: 14, exposureMultiplier: 1.2, ventilationM3PerHour: 2.1 },
  'electric-two-wheeler': {
    avgSpeedKmh: 26,
    exposureMultiplier: 1.35,
    ventilationM3PerHour: 0.72,
  },
  'carpool-3': { avgSpeedKmh: 24, exposureMultiplier: 0.8, ventilationM3PerHour: 0.55 },
  'auto-rickshaw': { avgSpeedKmh: 21, exposureMultiplier: 1.3, ventilationM3PerHour: 0.65 },
  'solo-petrol-car': { avgSpeedKmh: 24, exposureMultiplier: 0.8, ventilationM3PerHour: 0.55 },
};

export type CommuteAssumptionOverrides = Partial<
  Record<TransportModeId, Partial<ModeAssumptionSpec>>
>;

export function validateAmbientPm25(ambientPm25: number | null): void {
  if (ambientPm25 === null) return;
  if (
    !Number.isFinite(ambientPm25) ||
    ambientPm25 < 0 ||
    ambientPm25 > COMMUTE_MODEL_BOUNDS.maxAmbientPm25
  ) {
    throw new Error(
      `Ambient PM2.5 must be null or between 0 and ${COMMUTE_MODEL_BOUNDS.maxAmbientPm25} µg/m³.`,
    );
  }
}

export function calculateCommuteRow(
  modeId: TransportModeId,
  distanceKm: number,
  ambientPm25: number | null,
  overrides?: CommuteAssumptionOverrides,
): CommuteComparisonRow {
  validateCommuteDistance(distanceKm);
  validateAmbientPm25(ambientPm25);

  const emissionSpec = DOCUMENTED_EMISSION_FACTORS[modeId];
  const baseAssumptions = DEFAULT_COMMUTE_ASSUMPTIONS[modeId];
  const mergedAssumptions: ModeAssumptionSpec = {
    avgSpeedKmh: overrides?.[modeId]?.avgSpeedKmh ?? baseAssumptions.avgSpeedKmh,
    exposureMultiplier:
      overrides?.[modeId]?.exposureMultiplier ?? baseAssumptions.exposureMultiplier,
    ventilationM3PerHour:
      overrides?.[modeId]?.ventilationM3PerHour ?? baseAssumptions.ventilationM3PerHour,
  };

  if (
    !Number.isFinite(mergedAssumptions.avgSpeedKmh) ||
    mergedAssumptions.avgSpeedKmh <= 0 ||
    !Number.isFinite(mergedAssumptions.exposureMultiplier) ||
    mergedAssumptions.exposureMultiplier < 0 ||
    !Number.isFinite(mergedAssumptions.ventilationM3PerHour) ||
    mergedAssumptions.ventilationM3PerHour <= 0
  ) {
    throw new Error('Custom commute assumption overrides must contain valid positive values.');
  }

  const durationHours = distanceKm / mergedAssumptions.avgSpeedKmh;
  const durationMinutes = Math.round(durationHours * 60);
  const co2Kg = calculateTripCo2Kg(modeId, distanceKm);

  let inhaledPm25Ug: number | null = null;
  let exposureLevel: CommuteComparisonRow['exposureLevel'] = 'Unavailable';
  let exposureBasis: CommuteComparisonRow['exposureBasis'] = 'ambient-data-unavailable';

  if (ambientPm25 !== null) {
    inhaledPm25Ug =
      Math.round(
        ambientPm25 *
          mergedAssumptions.exposureMultiplier *
          mergedAssumptions.ventilationM3PerHour *
          durationHours *
          10,
      ) / 10;

    exposureBasis = 'modelled-microenvironment-estimate';
    if (inhaledPm25Ug > 45) {
      exposureLevel = 'Elevated';
    } else if (inhaledPm25Ug > 20) {
      exposureLevel = 'Moderate';
    } else {
      exposureLevel = 'Lower';
    }
  }

  const assumptionsNote = `${emissionSpec.factorReference} Modelled assumptions: ${mergedAssumptions.avgSpeedKmh} km/h avg speed, ${mergedAssumptions.exposureMultiplier}× ambient microenvironment factor, ${mergedAssumptions.ventilationM3PerHour} m³/h breathing rate (not a live route sensor measurement).`;

  return {
    modeId,
    label: emissionSpec.label,
    category: emissionSpec.category,
    distanceKm: Math.round(distanceKm * 10) / 10,
    durationMinutes,
    co2Kg,
    co2AccountingBoundary: CO2_ACCOUNTING_BOUNDARY,
    inhaledPm25Ug,
    exposureLevel,
    exposureBasis,
    isRouteMeasurement: false,
    assumptionsNote,
  };
}

export function compareAllCommuteModes(
  distanceKm: number,
  ambientPm25: number | null,
  overrides?: CommuteAssumptionOverrides,
): CommuteComparisonRow[] {
  const modeIds = Object.keys(DOCUMENTED_EMISSION_FACTORS) as TransportModeId[];
  return modeIds
    .map((id) => calculateCommuteRow(id, distanceKm, ambientPm25, overrides))
    .sort(
      (a, b) =>
        a.co2Kg - b.co2Kg ||
        (a.inhaledPm25Ug ?? Number.POSITIVE_INFINITY) -
          (b.inhaledPm25Ug ?? Number.POSITIVE_INFINITY),
    );
}
