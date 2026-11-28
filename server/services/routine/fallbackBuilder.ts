import {
  analyzeForecastActivityWindows,
  compareAllCommuteModes,
} from '../../../src/lib/aqiCompute';
import type {
  AirQualitySnapshot,
  HouseholdProfile,
  PersonalizedPlanResult,
} from '../../../src/types/vayu';
import { extractValidAmbientPm25 } from './promptBuilder';

/**
 * Maps internal/upstream Gemini exceptions into clean, user-safe fallback notices.
 * Never exposes raw upstream JSON payloads, HTTP internals, or stack traces.
 */
export function sanitizeGeminiErrorReason(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();

  if (lower.includes('abort') || lower.includes('timeout') || lower.includes('timed out')) {
    return 'AI personalization timed out before responding; showing the deterministic forecast-grounded routine instead.';
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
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
  if (lower.includes('json') || lower.includes('schema') || lower.includes('empty response')) {
    return 'AI personalization returned an unexpected format; showing the validated deterministic routine instead.';
  }
  return 'AI personalization is temporarily unavailable; showing the deterministic forecast-grounded routine instead.';
}

function formatHouseholdLabel(profile: HouseholdProfile): string {
  const labels = profile.sensitivityGroups.map((g) => {
    switch (g) {
      case 'children':
        return 'children';
      case 'seniors':
        return 'older adults';
      case 'asthma-respiratory':
        return 'respiratory sensitivity';
      case 'outdoor-runner':
        return 'outdoor exercisers';
      case 'remote-worker':
        return 'work-from-home schedule';
      default:
        return 'general adults';
    }
  });
  return labels.join(', ');
}

/**
 * Deterministic, forecast-grounded routine builder used when Gemini is unavailable
 * or returns invalid schema output.
 *
 * Strictly forbids silent PM2.5 fallback constants: when ambient PM2.5 or AQI is missing,
 * returns explicit insufficient-data guidance without fabricating numerical savings or exposure claims.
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
    ['children', 'seniors', 'asthma-respiratory'].includes(g),
  );
  const householdSummary = formatHouseholdLabel(profile);

  let headline: string;
  if (!hasValidAqi && !analysis.bestWindow) {
    headline = `${snapshot.location.name}: Insufficient live air-quality data — follow precautionary low-emission habits`;
  } else if (analysis.hasLowerExposureOutdoorWindow && analysis.bestWindow) {
    headline = `${snapshot.location.name}: Lower-exposure forecast window is ${analysis.bestWindow.startLabel}–${analysis.bestWindow.endLabel} (Indicative AQI ${analysis.bestWindow.avgAqi})`;
  } else {
    headline = `${snapshot.location.name}: Elevated pollution across forecast (${aqiText}) — prioritize indoor protection`;
  }

  const whyCards: PersonalizedPlanResult['whyThisWhyNowCards'] = [];

  if (!analysis.bestWindow) {
    whyCards.push({
      id: 'insufficient-forecast-data',
      actionTitle: 'Verify local air quality before scheduling outdoor exertion',
      whyThis: `Current snapshot for ${snapshot.location.name} does not contain enough contiguous valid forecast hours to rank outdoor windows.`,
      whyNow:
        'VayuSaathi AI does not substitute assumed PM2.5 readings or fixed safe-hour templates when forecast data is incomplete.',
      whatIsImpact:
        'Prevents relying on unverified exposure claims; refresh shortly or check local CPCB monitoring bulletins before outdoor exercise.',
      evidenceBasis: `${snapshot.sourceLabel} · Insufficient-data safeguard`,
      householdFit: `Tailored for ${householdSummary} using precautionary guidance until valid hourly data returns.`,
      assumptions: 'Requires ≥2 contiguous validated hourly forecast points spaced 60 minutes apart.',
      confidenceLevel: 'Low',
      limitations: 'Hourly forecast series is missing or non-contiguous; no relative exposure reduction can be computed.',
      priority: 'High',
    });
  } else if (analysis.hasLowerExposureOutdoorWindow) {
    whyCards.push({
      id: 'window-shift',
      actionTitle: `Prefer ${analysis.bestWindow.startLabel}–${analysis.bestWindow.endLabel} for outdoor tasks`,
      whyThis: `${snapshot.location.name} is currently at ${aqiText}${snapshot.cpcb.dominantLabel ? ` led by ${snapshot.cpcb.dominantLabel}` : ''}.`,
      whyNow: `Contiguous forecast predicts the lowest composite AQI (${analysis.bestWindow.avgAqi} · ${analysis.bestWindow.category}${analysis.bestWindow.avgPm25 !== null ? `, PM2.5 ${analysis.bestWindow.avgPm25} µg/m³` : ''}) between ${analysis.bestWindow.startLabel} and ${analysis.bestWindow.endLabel}.`,
      whatIsImpact:
        analysis.bestWindow.exposureReductionVsWorstPct !== null &&
        analysis.bestWindow.exposureReductionVsWorstPct > 0
          ? `Relative predicted index is ${analysis.bestWindow.exposureReductionVsWorstPct}% lower than the peak forecast window (${analysis.worstWindow?.startLabel}–${analysis.worstWindow?.endLabel}). Lower forecast exposure is not medical clearance.`
          : 'Forecast exposure remains relatively steady across available contiguous windows.',
      evidenceBasis: `${snapshot.sourceLabel} · Timestamp-validated 24h forecast`,
      householdFit: `Applies AQI ≤ ${analysis.appliedAqiThreshold} threshold calibrated for ${householdSummary} (preferred slot: ${profile.preferredOutdoorWindow}).`,
      assumptions: '2-hour contiguous sliding average over Open-Meteo CAMS hourly grid points.',
      confidenceLevel:
        snapshot.cpcb.classificationBasis === 'official-cpcb-measured' ? 'High' : 'Moderate',
      limitations:
        'Regional atmospheric forecast (~40–45 km grid) cannot detect hyper-local roadside or construction dust plumes; lower exposure is not clinical safety.',
      priority: 'High',
    });
  } else {
    whyCards.push({
      id: 'indoor-shift',
      actionTitle: 'Move outdoor exercise and prolonged errands indoors today',
      whyThis: `Every contiguous window over the next 24h exceeds your household threshold (AQI ≤ ${analysis.appliedAqiThreshold}); the lowest block still averages indicative AQI ${analysis.bestWindow.avgAqi}${analysis.bestWindow.avgPm25 !== null ? ` (${analysis.bestWindow.avgPm25} µg/m³ PM2.5)` : ''}.`,
      whyNow: hasSensitive
        ? 'Your household includes higher-sensitivity members (children, older adults, or respiratory sensitivity) who experience strain at lower pollution thresholds.'
        : 'Sustained elevated forecast concentrations increase inhaled dose during outdoor exertion.',
      whatIsImpact:
        'Avoids high-ventilation outdoor particulate inhalation; keeping windows closed during peak hours reduces indoor infiltration.',
      evidenceBasis: `${snapshot.sourceLabel} · Sensitivity-adjusted threshold (AQI ≤ ${analysis.appliedAqiThreshold})`,
      householdFit: `Enforces stricter AQI ≤ ${analysis.appliedAqiThreshold} threshold for ${householdSummary}.`,
      assumptions: 'Compares 2-hour contiguous CPCB-breakpoint forecast averages against sensitivity-adjusted limits.',
      confidenceLevel: 'Moderate',
      limitations:
        'Indoor air protection still depends on building sealing, cooking exhaust, and filtration capacity; not medical advice.',
      priority: 'High',
    });
  }

  if (userCommute && metroOption && userCommute.modeId !== 'metro-rail') {
    const co2Delta = Math.max(
      0,
      Math.round((userCommute.co2Kg - metroOption.co2Kg) * 100) / 100,
    );
    const exposureDetail =
      userCommute.inhaledPm25Ug !== null && metroOption.inhaledPm25Ug !== null
        ? `Modelled per-trip inhaled PM2.5 is ${userCommute.inhaledPm25Ug} µg vs ${metroOption.inhaledPm25Ug} µg on enclosed AC rail (ambient reference ${currentPm25} µg/m³).`
        : 'Ambient PM2.5 is unavailable, so inhaled particulate exposure is omitted rather than estimated.';

    whyCards.push({
      id: 'commute-switch',
      actionTitle: `Evaluate shifting ${profile.commuteDistanceKm} km ${userCommute.label} trip to ${metroOption.label}`,
      whyThis: `${userCommute.label} accounts for an estimated ${userCommute.co2Kg} kg operational CO₂ per one-way trip.`,
      whyNow: exposureDetail,
      whatIsImpact: `Shifting modes saves an estimated ${co2Delta} kg operational CO₂ per one-way trip (${Math.round(co2Delta * 10 * 10) / 10} kg across 10 weekly trips) under documented emission factors.`,
      evidenceBasis: 'Operational CO₂ emission factor & microenvironment exposure model',
      householdFit: `Computed directly from your ${profile.commuteDistanceKm} km ${userCommute.label} commute profile.`,
      assumptions: `India GHG Program operational tailpipe/grid factors (${userCommute.assumptionsNote}).`,
      confidenceLevel: currentPm25 !== null ? 'Moderate' : 'Low',
      limitations:
        'Microenvironment exposure multipliers are literature-based estimates, not live personal route monitors; Metro availability varies by corridor.',
      priority: co2Delta > 0.4 ? 'High' : 'Medium',
    });
  } else if (userCommute) {
    whyCards.push({
      id: 'commute-protect',
      actionTitle: `Maintain lower-emission ${userCommute.label} travel with exposure awareness`,
      whyThis: `${userCommute.label} keeps estimated operational CO₂ at ${userCommute.co2Kg} kg for your ${profile.commuteDistanceKm} km trip.`,
      whyNow:
        currentPm25 !== null && userCommute.inhaledPm25Ug !== null
          ? `At modelled ambient PM2.5 of ${currentPm25} µg/m³, estimated inhaled dose is ${userCommute.inhaledPm25Ug} µg per trip.`
          : 'Ambient PM2.5 is unavailable; monitor conditions before unmasked open-air travel.',
      whatIsImpact:
        'Preserves low operational carbon footprint; a well-fitted N95/FFP2 respirator reduces particulate inhalation on elevated-AQI days.',
      evidenceBasis: 'Operational transport emission model',
      householdFit: `Matches your existing ${profile.commuteDistanceKm} km ${userCommute.label} routine.`,
      assumptions: `Uses documented passenger-km operational CO₂ factors (${userCommute.assumptionsNote}).`,
      confidenceLevel: currentPm25 !== null ? 'Moderate' : 'Low',
      limitations:
        'Station-access walking/waiting stretches may temporarily raise exposure compared to enclosed cabin averages.',
      priority: 'Medium',
    });
  }

  whyCards.push({
    id: 'indoor-source-control',
    actionTitle:
      profile.cookingFuel === 'biomass-kerosene'
        ? 'Ventilate cooking zone immediately and minimize indoor smoke buildup'
        : profile.hasPurifier
          ? 'Run HEPA purifier continuously in primary occupied room with doors shut'
          : 'Use timed ventilation during lower-AQI hours + damp mopping to limit indoor dust',
    whyThis:
      currentPm25 !== null
        ? `Indoor air reflects outdoor infiltration (reference ambient PM2.5 ${currentPm25} µg/m³) combined with household cooking (${profile.cookingFuel}) and settled dust.`
        : `Indoor air quality depends on outdoor infiltration plus household cooking (${profile.cookingFuel}) and dust resuspension.`,
    whyNow: analysis.cleanestHourLabel
      ? `Lowest forecast hour is around ${analysis.cleanestHourLabel}; keep windows closed around peak hour ${analysis.peakHourLabel ?? 'peak periods'}.`
      : 'Controlled ventilation limits avoidable indoor particulate spikes.',
    whatIsImpact: profile.hasPurifier
      ? 'Sizing purifier CADR to 4–5 Air Changes per Hour (ACH) in a closed room supports consistent indoor particulate dilution.'
      : 'Exhaust ventilation during cooking and damp mopping reduce indoor combustion and coarse dust sources at zero hardware cost.',
    evidenceBasis: 'ASHRAE/EPA CADR sizing & indoor source-control principles',
    householdFit: `Adapted for ${profile.cookingFuel.toUpperCase()} cooking and ${profile.hasPurifier ? 'existing HEPA purifier ownership' : 'no-purifier low-cost interventions'}.`,
    assumptions: 'Single-zone room mixing with closed exterior envelope during peak outdoor PM2.5 hours.',
    confidenceLevel: 'Moderate',
    limitations:
      'Actual indoor PM2.5 depends on window leakage, filter condition, and cooking intensity; verify with a physical indoor monitor where available.',
    priority: 'Medium',
  });

  const scheduleSlots: PersonalizedPlanResult['scheduleSlots'] = [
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
        analysis.bestWindow && analysis.bestWindow.exposureReductionVsWorstPct !== null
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

  return {
    headline,
    language: profile.language,
    cautionNotice:
      'Informational environmental guidance grounded in deterministic calculations — not medical diagnosis, clinical clearance, or official regulatory advice.',
    whyThisWhyNowCards: whyCards,
    scheduleSlots,
    indoorPriorityTip: profile.hasPurifier
      ? 'Verify purifier CADR covers 4–5 ACH for your room volume in the Indoor Air module.'
      : 'Use the Indoor Air module to size a HEPA purifier (CADR m³/h) and review zero-cost ventilation steps.',
    commutePriorityTip:
      'Use the Sustainable Commute & What-If Simulator to inspect operational CO₂ savings versus modelled particulate exposure.',
  };
}
