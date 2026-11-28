import {
  TIME_CONSTANTS,
  type ActivityWindowAnalysis,
  type AirQualitySnapshot,
  type RoutineGroundedFacts,
} from '@vayu/shared';
import { systemClock, type Clock } from '../utils/clock';

/**
 * Strips ASCII control characters, bidi overrides, and prompt-injection delimiters
 * from untrusted user text prior to prompt interpolation or hashing.
 *
 * @param input - Untrusted optional user text.
 * @param maxLength - Maximum retained character length (default 200).
 * @returns Sanitized plain-text string.
 * @complexity Time: O(n), Space: O(n).
 */
export function sanitizeFreeText(input: string | undefined, maxLength = 200): string {
  if (!input) return '';
  let withoutControl = '';
  for (const ch of input) {
    const code = ch.charCodeAt(0);
    const isControl =
      code <= 0x1f ||
      code === 0x7f ||
      (code >= 0x202a && code <= 0x202e) ||
      (code >= 0x2066 && code <= 0x2069);
    withoutControl += isControl ? ' ' : ch;
  }
  return withoutControl
    .replace(/[`<>{}[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Extracts a fresh, finite ambient PM2.5 reading from a snapshot, returning `null`
 * rather than substituting any fallback constant when missing or stale.
 *
 * @param snapshot - Air-quality snapshot.
 * @returns Finite PM2.5 concentration (µg/m³) or `null`.
 * @complexity Time: O(p) where p ≤ 6 pollutants, Space: O(1).
 */
export function extractValidAmbientPm25(snapshot: AirQualitySnapshot): number | null {
  const pm25Entry = snapshot.currentPollutants.find((p) => p.key === 'pm25');
  return pm25Entry !== undefined &&
    pm25Entry.isStale !== true &&
    pm25Entry.value !== null &&
    Number.isFinite(pm25Entry.value)
    ? pm25Entry.value
    : null;
}

/**
 * Formats human-readable data freshness text using an injectable {@link Clock}.
 *
 * @param snapshot - Air-quality snapshot.
 * @param clock - Injectable clock.
 * @returns Plain-language freshness summary.
 * @complexity Time: O(1), Space: O(1).
 */
export function formatDataFreshnessNote(
  snapshot: AirQualitySnapshot,
  clock: Clock = systemClock,
): string {
  const ageMs = clock.nowMs() - Date.parse(snapshot.fetchedAtIso);
  const ageMinutes = Number.isFinite(ageMs)
    ? Math.max(0, Math.round(ageMs / TIME_CONSTANTS.MS_PER_MINUTE))
    : null;
  const cacheLabel = snapshot.cacheStatus === 'hit' ? 'cached' : 'freshly fetched';
  if (ageMinutes === null) {
    return `${snapshot.sourceLabel} (${cacheLabel})`;
  }
  return ageMinutes <= 1
    ? `${snapshot.sourceLabel} · Updated <1 min ago (${cacheLabel})`
    : `${snapshot.sourceLabel} · Updated ${ageMinutes} min ago (${cacheLabel})`;
}

/**
 * Builds deterministic grounded environmental facts attached to every routine response.
 *
 * @param snapshot - Air-quality snapshot.
 * @param analysis - Contiguous forecast window ranking.
 * @param currentPm25 - Validated ambient PM2.5 or `null`.
 * @param clock - Injectable clock for freshness calculation.
 * @returns Structured {@link RoutineGroundedFacts}.
 * @complexity Time: O(1), Space: O(1).
 */
export function buildGroundedFacts(
  snapshot: AirQualitySnapshot,
  analysis: ActivityWindowAnalysis,
  currentPm25: number | null,
  clock: Clock = systemClock,
): RoutineGroundedFacts {
  return {
    locationName: `${snapshot.location.name}${snapshot.location.region ? `, ${snapshot.location.region}` : ''}`,
    aqi: snapshot.cpcb.aqi,
    category: snapshot.cpcb.category,
    classificationBasis: snapshot.cpcb.classificationBasis,
    classificationLabel: snapshot.cpcb.classificationLabel,
    sourceLabel: snapshot.sourceLabel,
    fetchedAtIso: snapshot.fetchedAtIso,
    dataFreshnessNote: formatDataFreshnessNote(snapshot, clock),
    dominantPollutant: snapshot.cpcb.dominantLabel,
    ambientPm25Available: currentPm25 !== null,
    bestWindowLabel: analysis.bestWindow
      ? `${analysis.bestWindow.startLabel}–${analysis.bestWindow.endLabel}`
      : null,
    hasLowerExposureOutdoorWindow: analysis.hasLowerExposureOutdoorWindow,
    exposureReductionPct: analysis.bestWindow?.exposureReductionVsWorstPct ?? null,
  };
}

/**
 * Maps internal/upstream Gemini errors into clean, user-safe plain-language notices.
 * Never exposes raw upstream JSON payloads, HTTP internals, or stack traces.
 *
 * @param err - Caught runtime error or rejected value.
 * @returns Safe explanation suitable for end-user display.
 * @complexity Time: O(1), Space: O(1).
 */
export function sanitizeGeminiErrorReason(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();

  if (
    lower.includes('abort') ||
    lower.includes('timeout') ||
    lower.includes('timed out')
  ) {
    return 'AI personalization timed out before responding; showing the deterministic forecast-grounded routine instead.';
  }
  if (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota')
  ) {
    return 'AI personalization is temporarily rate-limited; showing the deterministic forecast-grounded routine instead.';
  }
  if (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('high demand')
  ) {
    return 'AI personalization is experiencing temporary high demand; showing the deterministic forecast-grounded routine instead.';
  }
  if (
    lower.includes('401') ||
    lower.includes('403') ||
    lower.includes('api_key') ||
    lower.includes('permission')
  ) {
    return 'AI personalization is not currently authorized on the server; showing the deterministic forecast-grounded routine instead.';
  }
  if (
    lower.includes('json') ||
    lower.includes('schema') ||
    lower.includes('empty response')
  ) {
    return 'AI personalization returned an unexpected format; showing the validated deterministic routine instead.';
  }
  return 'AI personalization is temporarily unavailable; showing the deterministic forecast-grounded routine instead.';
}
