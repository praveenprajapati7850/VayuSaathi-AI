import { CO2_ACCOUNTING_BOUNDARY, COMMUTE_MODEL_BOUNDS } from '../constants/commute';
import type { WhatIfScenarioInput, WhatIfScenarioResult } from '../types/commute';
import { calculateModeCommuteMetrics } from './particulateExposure';

/**
 * Simulates weekly, monthly, and annual operational CO₂ (kg), inhaled PM2.5 (µg), and
 * travel-time (min) deltas when shifting from a baseline commute mode to a target mode.
 *
 * @param input - Distance (km), weekly one-way trips, baseline/target modes, and ambient PM2.5.
 * @returns Quantified {@link WhatIfScenarioResult} with explicit assumptions.
 * @throws {RangeError} When `tripsPerWeek` or `distanceKmOneWay` is out of bounds.
 * @complexity Time: O(1), Space: O(1).
 */
export function simulateWhatIfModeShift(
  input: WhatIfScenarioInput,
): WhatIfScenarioResult {
  const { minTripsPerWeek, maxTripsPerWeek, weeksPerMonth, weeksPerYear } =
    COMMUTE_MODEL_BOUNDS;

  if (
    !Number.isFinite(input.tripsPerWeek) ||
    input.tripsPerWeek < minTripsPerWeek ||
    input.tripsPerWeek > maxTripsPerWeek
  ) {
    throw new RangeError(
      `Weekly trips must be between ${minTripsPerWeek} and ${maxTripsPerWeek}.`,
    );
  }

  const baselineRow = calculateModeCommuteMetrics(
    input.baselineMode,
    input.distanceKmOneWay,
    input.ambientPm25,
  );
  const targetRow = calculateModeCommuteMetrics(
    input.targetMode,
    input.distanceKmOneWay,
    input.ambientPm25,
  );

  const weeklyCo2SavedKg =
    Math.round((baselineRow.co2Kg - targetRow.co2Kg) * input.tripsPerWeek * 100) / 100;
  const monthlyCo2SavedKg = Math.round(weeklyCo2SavedKg * weeksPerMonth * 10) / 10;
  const annualCo2SavedKg = Math.round(weeklyCo2SavedKg * weeksPerYear * 10) / 10;

  let weeklyInhaledPm25DeltaUg: number | null = null;
  let inhaledExposureChangePct: number | null = null;
  let exposureUnavailableReason: string | null = null;

  if (baselineRow.inhaledPm25Ug !== null && targetRow.inhaledPm25Ug !== null) {
    const perTripDelta = targetRow.inhaledPm25Ug - baselineRow.inhaledPm25Ug;
    weeklyInhaledPm25DeltaUg = Math.round(perTripDelta * input.tripsPerWeek * 10) / 10;
    inhaledExposureChangePct =
      baselineRow.inhaledPm25Ug > 0
        ? Math.round((perTripDelta / baselineRow.inhaledPm25Ug) * 100)
        : 0;
  } else {
    exposureUnavailableReason =
      'Ambient PM2.5 is unavailable for this location; inhaled particulate exposure trade-offs cannot be computed without live ambient PM2.5.';
  }

  const weeklyTimeDeltaMinutes = Math.round(
    (targetRow.durationMinutes - baselineRow.durationMinutes) * input.tripsPerWeek,
  );

  return {
    weeklyCo2SavedKg,
    monthlyCo2SavedKg,
    annualCo2SavedKg,
    weeklyInhaledPm25DeltaUg,
    inhaledExposureChangePct,
    weeklyTimeDeltaMinutes,
    baselineRow,
    targetRow,
    co2AccountingBoundary: CO2_ACCOUNTING_BOUNDARY,
    exposureUnavailableReason,
    assumptions: [
      `CO₂ boundary: ${CO2_ACCOUNTING_BOUNDARY}`,
      `Baseline (${baselineRow.label}): ${baselineRow.assumptionsNote}`,
      `Target (${targetRow.label}): ${targetRow.assumptionsNote}`,
      'Monthly projection = weekly × 4.33; annual projection = weekly × 52.',
    ],
  };
}
