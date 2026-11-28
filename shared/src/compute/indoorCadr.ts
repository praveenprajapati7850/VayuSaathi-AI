import { INDOOR_MODEL_CONSTANTS } from '../constants/indoor';
import type { CadrSizingResult, RoomInput } from '../types/indoor';

/**
 * Validates numeric room geometry and purifier CADR inputs against physical bounds.
 *
 * @param input - Room dimensions (ft) and optional existing purifier CADR (m³/h).
 * @throws {RangeError} When any numeric field is non-finite or outside physical bounds.
 * @complexity Time: O(1), Space: O(1).
 */
export function validateRoomDimensions(
  input: Pick<RoomInput, 'lengthFt' | 'widthFt' | 'heightFt' | 'existingPurifierCadrM3h'>,
): void {
  const { lengthFt, widthFt, heightFt, existingPurifierCadrM3h } = input;
  const c = INDOOR_MODEL_CONSTANTS;

  if (
    !Number.isFinite(lengthFt) ||
    lengthFt < c.MIN_DIMENSION_FT ||
    lengthFt > c.MAX_DIMENSION_FT
  ) {
    throw new RangeError(
      `Room length must be between ${c.MIN_DIMENSION_FT} ft and ${c.MAX_DIMENSION_FT} ft.`,
    );
  }
  if (
    !Number.isFinite(widthFt) ||
    widthFt < c.MIN_DIMENSION_FT ||
    widthFt > c.MAX_DIMENSION_FT
  ) {
    throw new RangeError(
      `Room width must be between ${c.MIN_DIMENSION_FT} ft and ${c.MAX_DIMENSION_FT} ft.`,
    );
  }
  if (
    !Number.isFinite(heightFt) ||
    heightFt < c.MIN_HEIGHT_FT ||
    heightFt > c.MAX_HEIGHT_FT
  ) {
    throw new RangeError(
      `Ceiling height must be between ${c.MIN_HEIGHT_FT} ft and ${c.MAX_HEIGHT_FT} ft.`,
    );
  }
  if (
    !Number.isFinite(existingPurifierCadrM3h) ||
    existingPurifierCadrM3h < c.MIN_CADR_M3H ||
    existingPurifierCadrM3h > c.MAX_CADR_M3H
  ) {
    throw new RangeError(
      `Existing purifier CADR must be between ${c.MIN_CADR_M3H} and ${c.MAX_CADR_M3H} m³/h.`,
    );
  }
}

/**
 * Computes deterministic HEPA Clean Air Delivery Rate (CADR) sizing in m³/h strictly
 * from room volume and standard ASHRAE/AHAM Air Changes per Hour (4 ACH baseline, 5 ACH severe).
 *
 * @param input - Room geometry (ft) and existing purifier CADR (m³/h).
 * @returns Deterministic {@link CadrSizingResult}.
 * @complexity Time: O(1), Space: O(1).
 */
export function calculateDeterministicCadrSizing(
  input: Pick<RoomInput, 'lengthFt' | 'widthFt' | 'heightFt' | 'existingPurifierCadrM3h'>,
): CadrSizingResult {
  validateRoomDimensions(input);

  const c = INDOOR_MODEL_CONSTANTS;
  const areaSqFt = Math.round(input.lengthFt * input.widthFt);
  const volumeFt3 = Math.round(areaSqFt * input.heightFt);
  const volumeM3 = Math.round(volumeFt3 * c.CUBIC_FEET_TO_M3 * 10) / 10;

  const requiredCadrBaselineM3h = Math.ceil(volumeM3 * c.TARGET_ACH_BASELINE);
  const requiredCadrHighPollutionM3h = Math.ceil(volumeM3 * c.TARGET_ACH_HIGH_POLLUTION);
  const currentAch = Math.round((input.existingPurifierCadrM3h / volumeM3) * 10) / 10;

  let purifierAdequacy: CadrSizingResult['purifierAdequacy'];
  if (input.existingPurifierCadrM3h <= 0) {
    purifierAdequacy = 'None Installed';
  } else if (
    input.existingPurifierCadrM3h >=
    requiredCadrBaselineM3h * c.ADEQUACY_THRESHOLD_RATIO
  ) {
    purifierAdequacy = 'Adequate';
  } else {
    purifierAdequacy = 'Undersized';
  }

  return {
    areaSqFt,
    volumeFt3,
    volumeM3,
    targetAchBaseline: c.TARGET_ACH_BASELINE,
    targetAchHighPollution: c.TARGET_ACH_HIGH_POLLUTION,
    requiredCadrBaselineM3h,
    requiredCadrHighPollutionM3h,
    currentAch,
    purifierAdequacy,
  };
}
