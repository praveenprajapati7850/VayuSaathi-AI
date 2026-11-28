import {
  CPCB_HEALTH_ADVISORIES,
  CPCB_INDEX_BANDS,
  POLLUTANT_SPECS,
  type CpcbBreakpointSegment,
} from '../constants/cpcb';
import type { CpcbCategory, PollutantKey } from '../types/air';
import { atIndex } from './arrayAccess';

/** Detailed CPCB sub-index calculation output including severe-range ceiling indicator. */
export interface DetailedSubIndexResult {
  readonly subIndex: number;
  readonly category: Exclude<CpcbCategory, 'Insufficient Data'>;
  readonly exceedsSevereScaleCeiling: boolean;
}

/**
 * Maps a numeric Indian CPCB AQI value (0–500) to its official NAQI category band.
 *
 * @param aqi - Computed CPCB NAQI integer value.
 * @returns Official six-tier CPCB category label.
 * @complexity Time: O(1), Space: O(1).
 */
export function categoryFromCpcbAqi(
  aqi: number,
): Exclude<CpcbCategory, 'Insufficient Data'> {
  if (aqi <= CPCB_INDEX_BANDS.GOOD_MAX) return 'Good';
  if (aqi <= CPCB_INDEX_BANDS.SATISFACTORY_MAX) return 'Satisfactory';
  if (aqi <= CPCB_INDEX_BANDS.MODERATE_MAX) return 'Moderate';
  if (aqi <= CPCB_INDEX_BANDS.POOR_MAX) return 'Poor';
  if (aqi <= CPCB_INDEX_BANDS.VERY_POOR_MAX) return 'Very Poor';
  return 'Severe';
}

/**
 * Returns the official CPCB health impact guidance for a given NAQI category.
 *
 * @param category - CPCB category label.
 * @returns Plain-language health advisory string.
 * @complexity Time: O(1), Space: O(1).
 */
export function healthAdvisoryForCpcbCategory(category: CpcbCategory): string {
  return CPCB_HEALTH_ADVISORIES[category];
}

/**
 * Locates the matching breakpoint segment for a non-negative concentration using binary search
 * over pre-sorted, frozen CPCB breakpoint segments.
 *
 * @param segments - Sorted, contiguous CPCB breakpoint segments.
 * @param concentration - Concentration within `[0, max(cHigh)]`.
 * @returns Matching breakpoint segment or `null` when above all bounded segments.
 * @complexity Time: O(log k) where k is the number of breakpoint segments, Space: O(1).
 */
export function findBreakpointSegmentBinarySearch(
  segments: readonly CpcbBreakpointSegment[],
  concentration: number,
): CpcbBreakpointSegment | null {
  let low = 0;
  let high = segments.length - 1;

  while (low <= high) {
    const mid = (low + high) >>> 1;
    const segment = atIndex(segments, mid);
    const isBelowSegment =
      mid === 0 ? concentration < segment.cLow : concentration <= segment.cLow;
    if (isBelowSegment) {
      high = mid - 1;
    } else if (concentration > segment.cHigh) {
      low = mid + 1;
    } else {
      return segment;
    }
  }
  return null;
}

/**
 * Computes an Indian CPCB NAQI pollutant sub-index using O(log k) binary search over
 * frozen official breakpoint tables and CPCB piecewise linear interpolation.
 *
 * @param key - Supported CPCB pollutant identifier.
 * @param concentration - Averaged concentration (µg/m³ for PM/NO₂/SO₂/O₃; mg/m³ for CO).
 * @returns Sub-index detail or `null` when input is missing, NaN, infinite, or negative.
 * @complexity Time: O(log k), Space: O(1).
 */
export function computeCpcbSubIndexDetailed(
  key: PollutantKey,
  concentration: number | null | undefined,
): DetailedSubIndexResult | null {
  if (
    concentration === null ||
    concentration === undefined ||
    !Number.isFinite(concentration) ||
    concentration < 0
  ) {
    return null;
  }

  const spec = POLLUTANT_SPECS[key];
  const matched = findBreakpointSegmentBinarySearch(spec.boundedSegments, concentration);

  if (matched !== null) {
    const rawIndex =
      ((matched.iHigh - matched.iLow) / (matched.cHigh - matched.cLow)) *
        (concentration - matched.cLow) +
      matched.iLow;
    const subIndex = Math.round(rawIndex);
    return {
      subIndex,
      category: categoryFromCpcbAqi(subIndex),
      exceedsSevereScaleCeiling: false,
    };
  }

  const severeRaw =
    CPCB_INDEX_BANDS.SEVERE_MIN +
    (concentration - spec.severeThresholdExclusive) * spec.severeSlopeIndexPerUnit;
  const clamped = Math.min(CPCB_INDEX_BANDS.SEVERE_CEILING, Math.round(severeRaw));

  return {
    subIndex: clamped,
    category: 'Severe',
    exceedsSevereScaleCeiling: concentration > spec.severeNominalCeiling,
  };
}

/**
 * Convenience wrapper returning only the numeric CPCB sub-index (0–500) or `null`.
 *
 * @param key - Supported CPCB pollutant identifier.
 * @param concentration - Averaged pollutant concentration.
 * @returns Rounded CPCB sub-index or `null`.
 * @complexity Time: O(log k), Space: O(1).
 */
export function computeCpcbSubIndex(
  key: PollutantKey,
  concentration: number | null | undefined,
): number | null {
  return computeCpcbSubIndexDetailed(key, concentration)?.subIndex ?? null;
}
