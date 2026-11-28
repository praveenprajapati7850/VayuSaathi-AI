import type { WhatIfScenarioInput, WhatIfScenarioResult } from '../../types/vayu';
import { CO2_ACCOUNTING_BOUNDARY, COMMUTE_MODEL_BOUNDS } from './commuteEmissions';
import {
  calculateCommuteRow,
  type CommuteAssumptionOverrides,
} from './particulateExposure';

/**
 * Pure What-If lifestyle shift impact comparator.
 * Preserves signed (including negative) CO2 deltas and omits exposure math cleanly when ambient PM2.5 is null.
 */
export function simulateWhatIfCommute(
  input: WhatIfScenarioInput,
  overrides?: CommuteAssumptionOverrides,
): WhatIfScenarioResult {
  if (
    !Number.isFinite(input.tripsPerWeek) ||
    !Number.isInteger(input.tripsPerWeek) ||
    input.tripsPerWeek < COMMUTE_MODEL_BOUNDS.minTripsPerWeek ||
    input.tripsPerWeek > COMMUTE_MODEL_BOUNDS.maxTripsPerWeek
  ) {
    throw new Error(
      `Trips per week must be a whole number between ${COMMUTE_MODEL_BOUNDS.minTripsPerWeek} and ${COMMUTE_MODEL_BOUNDS.maxTripsPerWeek}.`,
    );
  }

  const baselineRow = calculateCommuteRow(
    input.baselineMode,
    input.distanceKmOneWay,
    input.ambientPm25,
    overrides,
  );
  const targetRow = calculateCommuteRow(
    input.targetMode,
    input.distanceKmOneWay,
    input.ambientPm25,
    overrides,
  );

  const co2DeltaPerTrip = baselineRow.co2Kg - targetRow.co2Kg;
  const weeklyCo2SavedKg = Math.round(co2DeltaPerTrip * input.tripsPerWeek * 100) / 100;
  const monthlyCo2SavedKg = Math.round(weeklyCo2SavedKg * 4.33 * 10) / 10;
  const annualCo2SavedKg = Math.round(weeklyCo2SavedKg * 52 * 10) / 10;

  let weeklyInhaledPm25DeltaUg: number | null = null;
  let inhaledExposureChangePct: number | null = null;
  let exposureUnavailableReason: string | null = null;

  if (baselineRow.inhaledPm25Ug !== null && targetRow.inhaledPm25Ug !== null) {
    const pmDeltaPerTrip = baselineRow.inhaledPm25Ug - targetRow.inhaledPm25Ug;
    weeklyInhaledPm25DeltaUg =
      Math.round(pmDeltaPerTrip * input.tripsPerWeek * 10) / 10;

    inhaledExposureChangePct =
      baselineRow.inhaledPm25Ug > 0
        ? Math.round(
            ((targetRow.inhaledPm25Ug - baselineRow.inhaledPm25Ug) /
              baselineRow.inhaledPm25Ug) *
              100,
          )
        : 0;
  } else {
    exposureUnavailableReason =
      'Ambient PM2.5 is currently unavailable, so inhaled particulate trade-offs are omitted instead of fabricated. Operational CO₂ estimates remain valid.';
  }

  const weeklyTimeDeltaMinutes =
    (targetRow.durationMinutes - baselineRow.durationMinutes) * input.tripsPerWeek;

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
      input.ambientPm25 !== null
        ? `Ambient PM2.5 reference: ${Math.round(input.ambientPm25 * 10) / 10} µg/m³ across ${input.tripsPerWeek} one-way trips/week (${input.distanceKmOneWay} km each).`
        : `Ambient PM2.5 unavailable; exposure estimates omitted for ${input.tripsPerWeek} one-way trips/week (${input.distanceKmOneWay} km each).`,
      baselineRow.assumptionsNote,
      targetRow.assumptionsNote,
      'Inhaled dose is a modelled microenvironment estimate (C × factor × breathing rate × duration) and is neither a live roadway measurement nor a clinical biomarker.',
    ],
  };
}
