import {
  CO2_ACCOUNTING_BOUNDARY,
  COMMUTE_MODEL_BOUNDS,
  DEFAULT_MODE_ASSUMPTIONS,
  DOCUMENTED_EMISSION_FACTORS,
  INHALED_EXPOSURE_THRESHOLDS_UG,
  TRANSPORT_MODE_ORDER,
} from '../constants/commute';
import type {
  CommuteComparisonRow,
  ModeAssumptionSpec,
  TransportModeId,
} from '../types/commute';
import { calculateTripCo2Kg, validateCommuteDistance } from './commuteEmissions';

/**
 * Validates optional ambient PM2.5 concentration (µg/m³), returning `null` when missing.
 *
 * @param ambientPm25 - Ambient PM2.5 in µg/m³ or `null`.
 * @returns Validated finite PM2.5 concentration or `null`.
 * @throws {RangeError} When a non-null concentration is non-finite, negative, or exceeds 2000 µg/m³.
 * @complexity Time: O(1), Space: O(1).
 */
export function validateAmbientPm25(ambientPm25: number | null): number | null {
  if (ambientPm25 === null) return null;
  if (
    !Number.isFinite(ambientPm25) ||
    ambientPm25 < 0 ||
    ambientPm25 > COMMUTE_MODEL_BOUNDS.maxAmbientPm25
  ) {
    throw new RangeError(
      `Ambient PM2.5 must be between 0 and ${COMMUTE_MODEL_BOUNDS.maxAmbientPm25} µg/m³.`,
    );
  }
  return ambientPm25;
}

function classifyExposureLevel(
  inhaledPm25Ug: number | null,
): CommuteComparisonRow['exposureLevel'] {
  if (inhaledPm25Ug === null) return 'Unavailable';
  if (inhaledPm25Ug <= INHALED_EXPOSURE_THRESHOLDS_UG.LOWER_MAX) return 'Lower';
  if (inhaledPm25Ug <= INHALED_EXPOSURE_THRESHOLDS_UG.MODERATE_MAX) return 'Moderate';
  return 'Elevated';
}

/**
 * Computes modelled per-trip operational CO₂ (kg) and inhaled PM2.5 dose (µg) for a
 * single urban transport mode using explicit microenvironment and ventilation assumptions.
 *
 * @param modeId - Transport mode identifier.
 * @param distanceKm - One-way commute distance in kilometers.
 * @param ambientPm25 - Ambient PM2.5 concentration in µg/m³ or `null` when unavailable.
 * @param assumptionOverride - Optional per-mode speed, multiplier, or breathing-rate override.
 * @returns Full {@link CommuteComparisonRow} with transparent accounting boundary.
 * @complexity Time: O(1), Space: O(1).
 */
export function calculateModeCommuteMetrics(
  modeId: TransportModeId,
  distanceKm: number,
  ambientPm25: number | null,
  assumptionOverride?: Partial<ModeAssumptionSpec>,
): CommuteComparisonRow {
  validateCommuteDistance(distanceKm);
  const validPm25 = validateAmbientPm25(ambientPm25);

  const emission = DOCUMENTED_EMISSION_FACTORS[modeId];
  const baseAssumptions = DEFAULT_MODE_ASSUMPTIONS[modeId];
  const avgSpeedKmh = assumptionOverride?.avgSpeedKmh ?? baseAssumptions.avgSpeedKmh;
  const exposureMultiplier =
    assumptionOverride?.exposureMultiplier ?? baseAssumptions.exposureMultiplier;
  const ventilationM3PerHour =
    assumptionOverride?.ventilationM3PerHour ?? baseAssumptions.ventilationM3PerHour;

  const durationHours = distanceKm / avgSpeedKmh;
  const durationMinutes = Math.max(1, Math.round(durationHours * 60));
  const co2Kg = calculateTripCo2Kg(modeId, distanceKm);

  const inhaledPm25Ug =
    validPm25 !== null
      ? Math.round(
          validPm25 * exposureMultiplier * ventilationM3PerHour * durationHours * 10,
        ) / 10
      : null;

  return {
    modeId,
    label: emission.label,
    category: emission.category,
    distanceKm,
    durationMinutes,
    co2Kg,
    co2AccountingBoundary: CO2_ACCOUNTING_BOUNDARY,
    inhaledPm25Ug,
    exposureLevel: classifyExposureLevel(inhaledPm25Ug),
    exposureBasis:
      inhaledPm25Ug !== null
        ? 'modelled-microenvironment-estimate'
        : 'ambient-data-unavailable',
    isRouteMeasurement: false,
    assumptionsNote: `Assumes ${avgSpeedKmh} km/h avg speed, ${exposureMultiplier}× microenvironment factor, and ${ventilationM3PerHour} m³/h breathing rate.`,
  };
}

/**
 * Evaluates all 8 supported urban transport modes for a given distance and ambient PM2.5,
 * sorted ascending by operational CO₂ (tie-breaking by inhaled PM2.5 dose).
 *
 * @param distanceKm - One-way commute distance in kilometers.
 * @param ambientPm25 - Ambient PM2.5 in µg/m³ or `null`.
 * @param overrides - Optional map of assumption overrides per mode.
 * @returns Sorted comparison rows across all modes.
 * @complexity Time: O(m log m) where m = 8 transport modes (effectively O(1)), Space: O(m).
 */
export function compareAllCommuteModes(
  distanceKm: number,
  ambientPm25: number | null,
  overrides?: Partial<Record<TransportModeId, Partial<ModeAssumptionSpec>>>,
): CommuteComparisonRow[] {
  const rows = TRANSPORT_MODE_ORDER.map((modeId) =>
    calculateModeCommuteMetrics(modeId, distanceKm, ambientPm25, overrides?.[modeId]),
  );

  return rows.sort((a, b) => {
    if (a.co2Kg !== b.co2Kg) return a.co2Kg - b.co2Kg;
    if (a.inhaledPm25Ug !== null && b.inhaledPm25Ug !== null) {
      return a.inhaledPm25Ug - b.inhaledPm25Ug;
    }
    return a.durationMinutes - b.durationMinutes;
  });
}
