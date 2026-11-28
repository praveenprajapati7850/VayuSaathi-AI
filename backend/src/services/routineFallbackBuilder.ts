import {
  analyzeForecastActivityWindows,
  compareAllCommuteModes,
  type ActivityWindowAnalysis,
  type AirQualitySnapshot,
  type CommuteComparisonRow,
  type HouseholdProfile,
  type PersonalizedPlanResult,
  type SensitivityGroup,
} from '@vayu/shared';
import { buildFallbackWhyCards } from './routineFallbackCards';
import { extractValidAmbientPm25, sanitizeGeminiErrorReason } from './routineFacts';

export { sanitizeGeminiErrorReason };

const HIGH_SENSITIVITY_GROUPS: ReadonlySet<SensitivityGroup> = new Set([
  'children',
  'seniors',
  'asthma-respiratory',
]);

function formatHouseholdLabel(profile: HouseholdProfile): string {
  const labels: Readonly<Record<SensitivityGroup, string>> = {
    'general-adult': 'general adults',
    children: 'children',
    seniors: 'older adults',
    'asthma-respiratory': 'respiratory sensitivity',
    'outdoor-runner': 'outdoor exercisers',
    'remote-worker': 'work-from-home schedule',
  };
  return profile.sensitivityGroups.map((group) => labels[group]).join(', ');
}

function buildFallbackScheduleSlots(
  snapshot: AirQualitySnapshot,
  profile: HouseholdProfile,
  analysis: ActivityWindowAnalysis,
  userCommute: CommuteComparisonRow | undefined,
): PersonalizedPlanResult['scheduleSlots'] {
  return [
    {
      timeWindow: analysis.bestWindow
        ? `${analysis.bestWindow.startLabel} – ${analysis.bestWindow.endLabel}`
        : 'Outdoor Check Required',
      activity: analysis.hasLowerExposureOutdoorWindow
        ? 'Primary outdoor errands or light activity'
        : 'Essential outdoor errands only (consider fitted N95)',
      guidance: analysis.bestWindow
        ? analysis.hasLowerExposureOutdoorWindow
          ? `Lowest forecast window averages indicative AQI ${analysis.bestWindow.avgAqi} (${analysis.bestWindow.category}). Lower forecast exposure does not guarantee medical safety for sensitive individuals.`
          : `All forecast windows exceed AQI ${analysis.appliedAqiThreshold}; move workouts indoors and shorten outdoor stays.`
        : 'Insufficient contiguous forecast hours to designate a preferred outdoor window.',
      exposureNote:
        analysis.bestWindow?.exposureReductionVsWorstPct !== null &&
        analysis.bestWindow?.exposureReductionVsWorstPct !== undefined
          ? `${analysis.bestWindow.exposureReductionVsWorstPct}% lower indicative AQI than peak forecast window`
          : 'Insufficient contiguous forecast data',
      indoorOutdoor: analysis.hasLowerExposureOutdoorWindow ? 'Outdoor' : 'Indoor',
    },
    {
      timeWindow: 'Commute Window',
      activity: `${userCommute?.label ?? 'Daily Commute'} (${profile.commuteDistanceKm} km one-way)`,
      guidance:
        (snapshot.cpcb.aqi ?? 0) > analysis.appliedAqiThreshold
          ? 'Prefer enclosed transit or AC recirculation; wear a fitted N95 on open-air stretches.'
          : 'Compare walking, cycling, or public transit in the Commute tab to balance operational CO₂ and exposure.',
      exposureNote: userCommute
        ? userCommute.inhaledPm25Ug !== null
          ? `Modelled ${userCommute.inhaledPm25Ug} µg PM2.5 inhaled · ${userCommute.co2Kg} kg CO₂/trip`
          : `Ambient PM2.5 unavailable · ${userCommute.co2Kg} kg CO₂/trip`
        : 'Modeled commute estimate',
      indoorOutdoor: 'Transit',
    },
    {
      timeWindow: analysis.worstWindow
        ? `${analysis.worstWindow.startLabel} – ${analysis.worstWindow.endLabel}`
        : 'Peak / Evening Hours',
      activity: 'Indoor envelope protection & kitchen exhaust discipline',
      guidance:
        'Keep exterior windows and balcony doors closed. Run kitchen exhaust during cooking and avoid indoor incense or smoke.',
      exposureNote: analysis.worstWindow
        ? `Peak forecast block: indicative AQI ${analysis.worstWindow.avgAqi}${analysis.worstWindow.avgPm25 !== null ? ` (${analysis.worstWindow.avgPm25} µg/m³ PM2.5)` : ''}`
        : 'General precautionary indoor window',
      indoorOutdoor: 'Indoor',
    },
  ];
}

/**
 * Deterministic, forecast-grounded routine builder used when Gemini is unavailable
 * or returns invalid schema output. Never substitutes silent PM2.5 fallback constants.
 *
 * @param snapshot - Validated air-quality snapshot.
 * @param profile - Validated household profile.
 * @returns Schema-compliant {@link PersonalizedPlanResult}.
 * @complexity Time: O(n log n) over ≤24 forecast hours, Space: O(n).
 */
export function buildDeterministicFallbackPlan(
  snapshot: AirQualitySnapshot,
  profile: HouseholdProfile,
): PersonalizedPlanResult {
  const analysis = analyzeForecastActivityWindows(snapshot.hourlyForecast, {
    windowSizeHours: 2,
    sensitivityGroups: profile.sensitivityGroups,
  });

  const currentPm25 = extractValidAmbientPm25(snapshot);
  const commuteOptions = compareAllCommuteModes(profile.commuteDistanceKm, currentPm25);
  const userCommute = commuteOptions.find((c) => c.modeId === profile.commuteMode);
  const metroOption = commuteOptions.find((c) => c.modeId === 'metro-rail');

  const hasValidAqi = snapshot.cpcb.aqi !== null;
  const aqiText = hasValidAqi
    ? `${snapshot.cpcb.classificationLabel} ${snapshot.cpcb.aqi} (${snapshot.cpcb.category})`
    : 'Insufficient valid pollutant data for CPCB AQI';

  const hasSensitive = profile.sensitivityGroups.some((g) =>
    HIGH_SENSITIVITY_GROUPS.has(g),
  );
  const householdSummary = formatHouseholdLabel(profile);

  const headline =
    !hasValidAqi && !analysis.bestWindow
      ? `${snapshot.location.name}: Insufficient live air-quality data — follow precautionary low-emission habits`
      : analysis.hasLowerExposureOutdoorWindow && analysis.bestWindow
        ? `${snapshot.location.name}: Lower-exposure forecast window is ${analysis.bestWindow.startLabel}–${analysis.bestWindow.endLabel} (Indicative AQI ${analysis.bestWindow.avgAqi})`
        : `${snapshot.location.name}: Elevated pollution across forecast (${aqiText}) — prioritize indoor protection`;

  return {
    headline,
    language: profile.language,
    cautionNotice:
      'Informational environmental guidance grounded in deterministic calculations — not medical diagnosis, clinical clearance, or official regulatory advice.',
    whyThisWhyNowCards: buildFallbackWhyCards({
      snapshot,
      profile,
      analysis,
      aqiText,
      hasSensitive,
      householdSummary,
      currentPm25,
      userCommute,
      metroOption,
    }),
    scheduleSlots: buildFallbackScheduleSlots(snapshot, profile, analysis, userCommute),
    indoorPriorityTip: profile.hasPurifier
      ? 'Verify purifier CADR covers 4–5 ACH for your room volume in the Indoor Air module.'
      : 'Use the Indoor Air module to size a HEPA purifier (CADR m³/h) and review zero-cost ventilation steps.',
    commutePriorityTip:
      'Use the Sustainable Commute & What-If Simulator to inspect operational CO₂ savings versus modelled particulate exposure.',
  };
}
