import { COMMUTE_MODEL_BOUNDS, DOCUMENTED_EMISSION_FACTORS } from '../constants/commute';
import type { TransportModeId } from '../types/commute';

/**
 * Validates one-way commute distance against explicit physical bounds (0.1–500 km).
 *
 * @param distanceKm - One-way commute distance in kilometers.
 * @throws {RangeError} When `distanceKm` is non-finite or out of bounds.
 * @complexity Time: O(1), Space: O(1).
 */
export function validateCommuteDistance(distanceKm: number): void {
  if (
    !Number.isFinite(distanceKm) ||
    distanceKm < COMMUTE_MODEL_BOUNDS.minDistanceKm ||
    distanceKm > COMMUTE_MODEL_BOUNDS.maxDistanceKm
  ) {
    throw new RangeError(
      `Commute distance must be between ${COMMUTE_MODEL_BOUNDS.minDistanceKm} km and ${COMMUTE_MODEL_BOUNDS.maxDistanceKm} km.`,
    );
  }
}

/**
 * Computes operational passenger-km CO₂e emissions (kg) for a single one-way trip.
 *
 * @param modeId - Transport mode identifier.
 * @param distanceKm - One-way distance in kilometers.
 * @returns Operational CO₂e emissions in kilograms rounded to 2 decimal places.
 * @complexity Time: O(1), Space: O(1).
 */
export function calculateTripCo2Kg(modeId: TransportModeId, distanceKm: number): number {
  validateCommuteDistance(distanceKm);
  const spec = DOCUMENTED_EMISSION_FACTORS[modeId];
  return Math.round(distanceKm * spec.co2KgPerKm * 100) / 100;
}
