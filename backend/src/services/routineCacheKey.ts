import type { AirQualitySnapshot, HouseholdProfile } from '@vayu/shared';
import { buildSha256CacheKey } from '../data-structures';
import { sanitizeFreeText } from './routineFacts';

/**
 * Builds a deterministic, privacy-preserving SHA-256 cache key incorporating every
 * environmental and household input without storing raw user notes verbatim.
 *
 * @param snapshot - Air-quality snapshot.
 * @param profile - Household sensitivity and commute profile.
 * @param modelName - Target model identifier.
 * @returns SHA-256 namespaced cache key.
 * @complexity Time: O(n log n) across canonical key fields, Space: O(n).
 */
export function buildRoutineCacheKey(
  snapshot: AirQualitySnapshot,
  profile: HouseholdProfile,
  modelName: string,
): string {
  const sanitizedNote = sanitizeFreeText(profile.customContext, 200);
  return buildSha256CacheKey('gemini-routine', {
    model: modelName,
    location: {
      lat: snapshot.location.lat.toFixed(3),
      lon: snapshot.location.lon.toFixed(3),
      name: snapshot.location.name,
    },
    cpcbAqi: snapshot.cpcb.aqi,
    cpcbCategory: snapshot.cpcb.category,
    classificationBasis: snapshot.cpcb.classificationBasis,
    pollutantFingerprint: snapshot.currentPollutants.map((p) => ({
      key: p.key,
      value: p.value,
      basis: p.observationBasis,
      stale: p.isStale ?? false,
    })),
    forecastFingerprint: snapshot.hourlyForecast.slice(0, 24).map((h) => ({
      t: h.timeIso,
      aqi: h.estimatedAqi,
      pm25: h.pm25,
      dom: h.dominantPollutant,
    })),
    profile: {
      sensitivityGroups: [...profile.sensitivityGroups].sort(),
      commuteMode: profile.commuteMode,
      commuteDistanceKm: profile.commuteDistanceKm,
      preferredOutdoorWindow: profile.preferredOutdoorWindow,
      cookingFuel: profile.cookingFuel,
      hasPurifier: profile.hasPurifier,
      language: profile.language,
      customContext: sanitizedNote,
    },
  });
}
