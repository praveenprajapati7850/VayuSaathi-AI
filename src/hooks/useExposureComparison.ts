import { useMemo } from 'react';
import {
  calculateRoomCadr,
  COMMUTE_MODEL_BOUNDS,
  compareAllCommuteModes,
  INDOOR_MODEL_BOUNDS,
  recommendIndoorInterventions,
  simulateWhatIfCommute,
  type CommuteAssumptionOverrides,
} from '../lib/aqiCompute';
import type {
  CadrRecommendation,
  CommuteComparisonRow,
  IndoorIntervention,
  RoomInput,
  TransportModeId,
  WhatIfScenarioResult,
} from '../types/vayu';

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function useCommuteComparison(
  distanceKm: number,
  ambientPm25: number | null,
  overrides?: CommuteAssumptionOverrides,
): { safeDistanceKm: number; rows: CommuteComparisonRow[] } {
  const safeDistanceKm = clampNumber(
    distanceKm,
    COMMUTE_MODEL_BOUNDS.minDistanceKm,
    COMMUTE_MODEL_BOUNDS.maxDistanceKm,
  );

  const rows = useMemo(
    () => compareAllCommuteModes(safeDistanceKm, ambientPm25, overrides),
    [safeDistanceKm, ambientPm25, overrides],
  );

  return { safeDistanceKm, rows };
}

export function useWhatIfComparison(params: {
  distanceKm: number;
  tripsPerWeek: number;
  baselineMode: TransportModeId;
  targetMode: TransportModeId;
  ambientPm25: number | null;
  overrides?: CommuteAssumptionOverrides;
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
      simulateWhatIfCommute(
        {
          distanceKmOneWay: safeDistanceKm,
          tripsPerWeek: safeTripsPerWeek,
          baselineMode: params.baselineMode,
          targetMode: params.targetMode,
          ambientPm25: params.ambientPm25,
        },
        params.overrides,
      ),
    [
      safeDistanceKm,
      safeTripsPerWeek,
      params.baselineMode,
      params.targetMode,
      params.ambientPm25,
      params.overrides,
    ],
  );
}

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
        INDOOR_MODEL_BOUNDS.minHorizontalFt,
        INDOOR_MODEL_BOUNDS.maxHorizontalFt,
      ),
      widthFt: clampNumber(
        rawRoomInput.widthFt,
        INDOOR_MODEL_BOUNDS.minHorizontalFt,
        INDOOR_MODEL_BOUNDS.maxHorizontalFt,
      ),
      heightFt: clampNumber(
        rawRoomInput.heightFt,
        INDOOR_MODEL_BOUNDS.minHeightFt,
        INDOOR_MODEL_BOUNDS.maxHeightFt,
      ),
      existingPurifierCadrM3h: clampNumber(
        rawRoomInput.existingPurifierCadrM3h,
        0,
        INDOOR_MODEL_BOUNDS.maxPurifierCadrM3h,
      ),
    }),
    [rawRoomInput],
  );

  const cadrResult = useMemo(
    () => calculateRoomCadr(validatedInput),
    [validatedInput],
  );

  const interventions = useMemo(
    () => recommendIndoorInterventions(validatedInput, cleanestHourLabel),
    [validatedInput, cleanestHourLabel],
  );

  return { validatedInput, cadrResult, interventions };
}
