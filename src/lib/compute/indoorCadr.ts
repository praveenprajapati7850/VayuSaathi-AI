import type { CadrSizingResult, RoomInput } from '../../types/vayu';

export const FT3_TO_M3 = 0.0283168466;

export const INDOOR_MODEL_BOUNDS = {
  minHorizontalFt: 2,
  maxHorizontalFt: 200,
  minHeightFt: 6,
  maxHeightFt: 30,
  maxPurifierCadrM3h: 5000,
  maxOutdoorPm25: 2000,
} as const;

export const CADR_TARGET_ACH = {
  baseline: 4,
  highPollution: 5,
} as const;

/**
 * Strictly validates room dimensions, purifier CADR, and outdoor PM2.5 inputs.
 */
export function validateRoomInput(input: RoomInput): void {
  if (
    !Number.isFinite(input.lengthFt) ||
    !Number.isFinite(input.widthFt) ||
    !Number.isFinite(input.heightFt)
  ) {
    throw new Error('Room length, width, and ceiling height must be finite numbers.');
  }
  if (
    input.lengthFt < INDOOR_MODEL_BOUNDS.minHorizontalFt ||
    input.lengthFt > INDOOR_MODEL_BOUNDS.maxHorizontalFt ||
    input.widthFt < INDOOR_MODEL_BOUNDS.minHorizontalFt ||
    input.widthFt > INDOOR_MODEL_BOUNDS.maxHorizontalFt
  ) {
    throw new Error(
      `Room length and width must be between ${INDOOR_MODEL_BOUNDS.minHorizontalFt} ft and ${INDOOR_MODEL_BOUNDS.maxHorizontalFt} ft.`,
    );
  }
  if (
    input.heightFt < INDOOR_MODEL_BOUNDS.minHeightFt ||
    input.heightFt > INDOOR_MODEL_BOUNDS.maxHeightFt
  ) {
    throw new Error(
      `Ceiling height must be between ${INDOOR_MODEL_BOUNDS.minHeightFt} ft and ${INDOOR_MODEL_BOUNDS.maxHeightFt} ft.`,
    );
  }
  if (
    !Number.isFinite(input.existingPurifierCadrM3h) ||
    input.existingPurifierCadrM3h < 0 ||
    input.existingPurifierCadrM3h > INDOOR_MODEL_BOUNDS.maxPurifierCadrM3h
  ) {
    throw new Error(
      `Purifier CADR must be between 0 and ${INDOOR_MODEL_BOUNDS.maxPurifierCadrM3h} m³/h.`,
    );
  }
  if (input.outdoorPm25 !== null) {
    if (
      !Number.isFinite(input.outdoorPm25) ||
      input.outdoorPm25 < 0 ||
      input.outdoorPm25 > INDOOR_MODEL_BOUNDS.maxOutdoorPm25
    ) {
      throw new Error(
        `Outdoor PM2.5 must be null or between 0 and ${INDOOR_MODEL_BOUNDS.maxOutdoorPm25} µg/m³.`,
      );
    }
  }
}

/**
 * Pure deterministic room geometry, volume (m³), ACH, and HEPA CADR sizing calculation.
 * Completely independent of outdoor concentration scenarios or sensor estimates.
 */
export function calculateCadrSizing(input: RoomInput): CadrSizingResult {
  validateRoomInput(input);

  const areaSqFt = Math.round(input.lengthFt * input.widthFt * 10) / 10;
  const volumeFt3 = Math.round(areaSqFt * input.heightFt * 10) / 10;
  const volumeM3 = Math.round(volumeFt3 * FT3_TO_M3 * 10) / 10;

  const targetAchBaseline = CADR_TARGET_ACH.baseline;
  const targetAchHighPollution = CADR_TARGET_ACH.highPollution;

  const requiredCadrBaselineM3h = Math.ceil(volumeM3 * targetAchBaseline);
  const requiredCadrHighPollutionM3h = Math.ceil(volumeM3 * targetAchHighPollution);

  const purifierCadr = input.existingPurifierCadrM3h;
  const currentAch = volumeM3 > 0 ? Math.round((purifierCadr / volumeM3) * 10) / 10 : 0;

  let purifierAdequacy: CadrSizingResult['purifierAdequacy'] = 'None Installed';
  if (purifierCadr > 0) {
    purifierAdequacy = currentAch >= targetAchBaseline ? 'Adequate' : 'Undersized';
  }

  return {
    areaSqFt,
    volumeFt3,
    volumeM3,
    targetAchBaseline,
    targetAchHighPollution,
    requiredCadrBaselineM3h,
    requiredCadrHighPollutionM3h,
    currentAch,
    purifierAdequacy,
  };
}
