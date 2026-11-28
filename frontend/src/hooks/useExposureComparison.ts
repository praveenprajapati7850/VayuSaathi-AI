import { useMemo } from 'react';
import {
  calculateCadrRecommendation,
  COMMUTE_MODEL_BOUNDS,
  compareAllCommuteModes,
  INDOOR_MODEL_CONSTANTS,
  LOW_COST_INDOOR_INTERVENTIONS,
  simulateWhatIfModeShift,
  type CadrRecommendation,
  type CommuteComparisonRow,
  type IndoorIntervention,
  type RoomInput,
  type TransportModeId,
  type WhatIfScenarioResult,
} from '@vayu/shared';

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function tailorIndoorInterventions(
  input: RoomInput,
  cleanestHourLabel: string | null,
): IndoorIntervention[] {
  const tailored: IndoorIntervention[] = [];
  for (const item of LOW_COST_INDOOR_INTERVENTIONS) {
    if (item.id === 'timed-ventilation' && cleanestHourLabel) {
      tailored.push({
        id: item.id,
        title: item.title,
        costTier: item.costTier,
        expectedImpact: item.expectedImpact,
        whyItWorks: item.whyItWorks,
        timingNote: `Forecast lowest-exposure window near ${cleanestHourLabel}.`,
      });
    } else if (
      item.id === 'kitchen-exhaust' &&
      input.cookingFuel === 'biomass-kerosene'
    ) {
      tailored.push({
        id: item.id,
        title: item.title,
        costTier: item.costTier,
        expectedImpact:
          'Biomass/kerosene emits extreme indoor PM2.5; prioritize outdoor/vented cooking and transition toward LPG/induction when feasible.',
        whyItWorks: item.whyItWorks,
        timingNote: item.timingNote,
      });
    } else {
      tailored.push(item);
    }
  }
  return tailored;
}

/**
 * Memoized hook comparing all urban commute modes for a clamped distance and ambient PM2.5.
 *
 * @param distanceKm - One-way commute distance in km.
 * @param ambientPm25 - Current ambient PM2.5 in µg/m³ or null if unavailable.
 * @returns Clamped distance and deterministic mode comparison rows.
 * @complexity O(m) where m is the number of transport modes
 */
export function useCommuteComparison(
  distanceKm: number,
  ambientPm25: number | null,
): { safeDistanceKm: number; rows: CommuteComparisonRow[] } {
  const safeDistanceKm = clampNumber(
    distanceKm,
    COMMUTE_MODEL_BOUNDS.minDistanceKm,
    COMMUTE_MODEL_BOUNDS.maxDistanceKm,
  );

  const rows = useMemo(
    () => compareAllCommuteModes(safeDistanceKm, ambientPm25),
    [safeDistanceKm, ambientPm25],
  );

  return { safeDistanceKm, rows };
}

/**
 * Memoized hook computing a baseline-vs-target What-If commute shift scenario.
 *
 * @param params - Commute shift parameters.
 * @returns Deterministic `WhatIfScenarioResult`.
 * @complexity O(1)
 */
export function useWhatIfComparison(params: {
  distanceKm: number;
  tripsPerWeek: number;
  baselineMode: TransportModeId;
  targetMode: TransportModeId;
  ambientPm25: number | null;
}): WhatIfScenarioResult {
  const safeDistanceKm = clampNumber(
    params.distanceKm,
    COMMUTE_MODEL_BOUNDS.minDistanceKm,
    COMMUTE_MODEL_BOUNDS.maxDistanceKm,
  );
  const safeTripsPerWeek = Math.round(
    clampNumber(
      params.tripsPerWeek,
      COMMUTE_MODEL_BOUNDS.minTripsPerWeek,
      COMMUTE_MODEL_BOUNDS.maxTripsPerWeek,
    ),
  );

  return useMemo(
    () =>
      simulateWhatIfModeShift({
        distanceKmOneWay: safeDistanceKm,
        tripsPerWeek: safeTripsPerWeek,
        baselineMode: params.baselineMode,
        targetMode: params.targetMode,
        ambientPm25: params.ambientPm25,
      }),
    [
      safeDistanceKm,
      safeTripsPerWeek,
      params.baselineMode,
      params.targetMode,
      params.ambientPm25,
    ],
  );
}

/**
 * Memoized hook validating room dimensions and computing HEPA CADR sizing and interventions.
 *
 * @param rawRoomInput - Raw user-entered room dimensions, fuel, ventilation, and existing CADR.
 * @param cleanestHourLabel - Optional cleanest forecast hour label for ventilation tips.
 * @returns Clamped `RoomInput`, deterministic `CadrRecommendation`, and tailored interventions.
 * @complexity O(1)
 */
export function useIndoorExposureModel(
  rawRoomInput: RoomInput,
  cleanestHourLabel: string | null,
): {
  validatedInput: RoomInput;
  cadrResult: CadrRecommendation;
  interventions: IndoorIntervention[];
} {
  const validatedInput = useMemo<RoomInput>(
    () => ({
      ...rawRoomInput,
      lengthFt: clampNumber(
        rawRoomInput.lengthFt,
        INDOOR_MODEL_CONSTANTS.MIN_DIMENSION_FT,
        INDOOR_MODEL_CONSTANTS.MAX_DIMENSION_FT,
      ),
      widthFt: clampNumber(
        rawRoomInput.widthFt,
        INDOOR_MODEL_CONSTANTS.MIN_DIMENSION_FT,
        INDOOR_MODEL_CONSTANTS.MAX_DIMENSION_FT,
      ),
      heightFt: clampNumber(
        rawRoomInput.heightFt,
        INDOOR_MODEL_CONSTANTS.MIN_HEIGHT_FT,
        INDOOR_MODEL_CONSTANTS.MAX_HEIGHT_FT,
      ),
      existingPurifierCadrM3h: clampNumber(
        rawRoomInput.existingPurifierCadrM3h,
        INDOOR_MODEL_CONSTANTS.MIN_CADR_M3H,
        INDOOR_MODEL_CONSTANTS.MAX_CADR_M3H,
      ),
    }),
    [rawRoomInput],
  );

  const cadrResult = useMemo(
    () => calculateCadrRecommendation(validatedInput),
    [validatedInput],
  );
  const interventions = useMemo(
    () => tailorIndoorInterventions(validatedInput, cleanestHourLabel),
    [validatedInput, cleanestHourLabel],
  );

  return { validatedInput, cadrResult, interventions };
}
