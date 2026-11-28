import {
  COOKING_PM25_CONTRIBUTIONS,
  INDOOR_MODEL_CONSTANTS,
  VENTILATION_INFILTRATION_FACTORS,
} from '../constants/indoor';
import type {
  CadrRecommendation,
  CadrSizingResult,
  IndoorConcentrationScenario,
  RoomInput,
} from '../types/indoor';
import { calculateDeterministicCadrSizing } from './indoorCadr';

/**
 * Evaluates a steady-state single-zone indoor PM2.5 mass-balance scenario (µg/m³).
 * Returns `null` when outdoor reference PM2.5 is unavailable so no placeholder value is fabricated.
 *
 * @param input - Room cooking fuel, ventilation mode, and outdoor reference PM2.5 (µg/m³).
 * @param sizing - Pre-computed deterministic CADR sizing for the room.
 * @returns Modelled concentration scenario or `null` when outdoor PM2.5 is missing/invalid.
 * @complexity Time: O(1), Space: O(1).
 */
export function calculateIndoorConcentrationScenario(
  input: RoomInput,
  sizing: CadrSizingResult,
): IndoorConcentrationScenario | null {
  if (
    input.outdoorPm25 === null ||
    !Number.isFinite(input.outdoorPm25) ||
    input.outdoorPm25 < 0 ||
    input.outdoorPm25 > INDOOR_MODEL_CONSTANTS.MAX_OUTDOOR_PM25
  ) {
    return null;
  }

  const infiltrationFactorUsed = VENTILATION_INFILTRATION_FACTORS[input.ventilation];
  const cookingContributionPm25 = COOKING_PM25_CONTRIBUTIONS[input.cookingFuel];
  const naturalRemovalRatePerHour = INDOOR_MODEL_CONSTANTS.NATURAL_REMOVAL_RATE_PER_HOUR;

  const baseIndoor = input.outdoorPm25 * infiltrationFactorUsed + cookingContributionPm25;

  const currentDilutionFactor =
    naturalRemovalRatePerHour / (naturalRemovalRatePerHour + sizing.currentAch);
  const recommendedDilutionFactor =
    naturalRemovalRatePerHour /
    (naturalRemovalRatePerHour + sizing.targetAchHighPollution);

  return {
    isModelledScenario: true,
    isSensorReading: false,
    outdoorReferencePm25: Math.round(input.outdoorPm25 * 10) / 10,
    infiltrationFactorUsed,
    cookingContributionPm25,
    naturalRemovalRatePerHour,
    estimatedIndoorPm25: Math.round(baseIndoor * currentDilutionFactor * 10) / 10,
    estimatedWithRecommendedPurifierPm25:
      Math.round(baseIndoor * recommendedDilutionFactor * 10) / 10,
    disclaimer:
      'Modelled single-zone steady-state scenario — NOT an actual indoor sensor reading. Real indoor PM2.5 varies with door leakage, cooking duration, and filter condition.',
  };
}

/**
 * Combines deterministic HEPA CADR sizing with an optional steady-state indoor PM2.5
 * concentration scenario and explicit physical assumption disclosures.
 *
 * @param input - Complete room geometry, cooking fuel, ventilation, and ambient PM2.5 input.
 * @returns Combined {@link CadrRecommendation}.
 * @complexity Time: O(1), Space: O(1).
 */
export function calculateCadrRecommendation(input: RoomInput): CadrRecommendation {
  const sizing = calculateDeterministicCadrSizing(input);
  const concentrationScenario = calculateIndoorConcentrationScenario(input, sizing);

  const scenarioUnavailableReason =
    concentrationScenario === null
      ? 'Outdoor PM2.5 is unavailable for this location, so indoor concentration scenario modeling is omitted rather than estimated from an assumed baseline. Deterministic CADR sizing above depends only on room volume and remains valid.'
      : null;

  return {
    sizing,
    concentrationScenario,
    scenarioUnavailableReason,
    assumptions: [
      `Deterministic CADR sizing = Room volume (${sizing.volumeM3} m³) × target ACH (${sizing.targetAchBaseline} ACH baseline / ${sizing.targetAchHighPollution} ACH severe smog).`,
      'Room air assumed well-mixed with exterior windows and doors closed during active HEPA filtration.',
      `Ventilation infiltration assumption (${input.ventilation}): factor ${VENTILATION_INFILTRATION_FACTORS[input.ventilation]}.`,
      `Cooking source assumption (${input.cookingFuel}): +${COOKING_PM25_CONTRIBUTIONS[input.cookingFuel]} µg/m³ illustrative baseline increment.`,
      `Natural deposition + exfiltration removal rate assumed at ${INDOOR_MODEL_CONSTANTS.NATURAL_REMOVAL_RATE_PER_HOUR} h⁻¹.`,
    ],
  };
}
