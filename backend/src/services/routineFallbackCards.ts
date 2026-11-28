import type {
  ActivityWindowAnalysis,
  AirQualitySnapshot,
  CommuteComparisonRow,
  HouseholdProfile,
  WhyThisWhyNowItem,
} from '@vayu/shared';

const HIGH_CO2_PRIORITY_THRESHOLD_KG = 0.4;
const WEEKLY_COMMUTE_TRIPS_REFERENCE = 10;

/** Input context assembled for deterministic "Why This, Why Now?" card generation. */
export interface FallbackCardsContext {
  readonly snapshot: AirQualitySnapshot;
  readonly profile: HouseholdProfile;
  readonly analysis: ActivityWindowAnalysis;
  readonly aqiText: string;
  readonly hasSensitive: boolean;
  readonly householdSummary: string;
  readonly currentPm25: number | null;
  readonly userCommute: CommuteComparisonRow | undefined;
  readonly metroOption: CommuteComparisonRow | undefined;
}

function buildOutdoorCard(ctx: FallbackCardsContext): WhyThisWhyNowItem {
  const { snapshot, profile, analysis, aqiText, hasSensitive, householdSummary } = ctx;
  if (!analysis.bestWindow) {
    return {
      id: 'insufficient-forecast-data',
      actionTitle: 'Verify local air quality before scheduling outdoor exertion',
      whyThis: `Current snapshot for ${snapshot.location.name} does not contain enough contiguous valid forecast hours to rank outdoor windows.`,
      whyNow:
        'VayuSaathi AI does not substitute assumed PM2.5 readings or fixed safe-hour templates when forecast data is incomplete.',
      whatIsImpact:
        'Prevents relying on unverified exposure claims; refresh shortly or check local CPCB monitoring bulletins before outdoor exercise.',
      evidenceBasis: `${snapshot.sourceLabel} · Insufficient-data safeguard`,
      householdFit: `Tailored for ${householdSummary} using precautionary guidance until valid hourly data returns.`,
      assumptions:
        'Requires ≥2 contiguous validated hourly forecast points spaced 60 minutes apart.',
      confidenceLevel: 'Low',
      limitations:
        'Hourly forecast series is missing or non-contiguous; no relative exposure reduction can be computed.',
      priority: 'High',
    };
  }

  if (analysis.hasLowerExposureOutdoorWindow) {
    return {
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
      assumptions:
        '2-hour contiguous sliding average over Open-Meteo CAMS hourly grid points.',
      confidenceLevel:
        snapshot.cpcb.classificationBasis === 'official-cpcb-measured'
          ? 'High'
          : 'Moderate',
      limitations:
        'Regional atmospheric forecast (~40–45 km grid) cannot detect hyper-local roadside or construction dust plumes; lower exposure is not clinical safety.',
      priority: 'High',
    };
  }

  return {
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
    assumptions:
      'Compares 2-hour contiguous CPCB-breakpoint forecast averages against sensitivity-adjusted limits.',
    confidenceLevel: 'Moderate',
    limitations:
      'Indoor air protection still depends on building sealing, cooking exhaust, and filtration capacity; not medical advice.',
    priority: 'High',
  };
}

function buildCommuteCard(ctx: FallbackCardsContext): WhyThisWhyNowItem | null {
  const { profile, currentPm25, userCommute, metroOption } = ctx;
  if (!userCommute) return null;

  if (metroOption && userCommute.modeId !== 'metro-rail') {
    const co2Delta = Math.max(
      0,
      Math.round((userCommute.co2Kg - metroOption.co2Kg) * 100) / 100,
    );
    const exposureDetail =
      userCommute.inhaledPm25Ug !== null && metroOption.inhaledPm25Ug !== null
        ? `Modelled per-trip inhaled PM2.5 is ${userCommute.inhaledPm25Ug} µg vs ${metroOption.inhaledPm25Ug} µg on enclosed AC rail (ambient reference ${currentPm25} µg/m³).`
        : 'Ambient PM2.5 is unavailable, so inhaled particulate exposure is omitted rather than estimated.';

    return {
      id: 'commute-switch',
      actionTitle: `Evaluate shifting ${profile.commuteDistanceKm} km ${userCommute.label} trip to ${metroOption.label}`,
      whyThis: `${userCommute.label} accounts for an estimated ${userCommute.co2Kg} kg operational CO₂ per one-way trip.`,
      whyNow: exposureDetail,
      whatIsImpact: `Shifting modes saves an estimated ${co2Delta} kg operational CO₂ per one-way trip (${Math.round(co2Delta * WEEKLY_COMMUTE_TRIPS_REFERENCE * 10) / 10} kg across ${WEEKLY_COMMUTE_TRIPS_REFERENCE} weekly trips) under documented emission factors.`,
      evidenceBasis: 'Operational CO₂ emission factor & microenvironment exposure model',
      householdFit: `Computed directly from your ${profile.commuteDistanceKm} km ${userCommute.label} commute profile.`,
      assumptions: `India GHG Program operational tailpipe/grid factors (${userCommute.assumptionsNote}).`,
      confidenceLevel: currentPm25 !== null ? 'Moderate' : 'Low',
      limitations:
        'Microenvironment exposure multipliers are literature-based estimates, not live personal route monitors; Metro availability varies by corridor.',
      priority: co2Delta > HIGH_CO2_PRIORITY_THRESHOLD_KG ? 'High' : 'Medium',
    };
  }

  return {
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
  };
}

function buildIndoorCard(ctx: FallbackCardsContext): WhyThisWhyNowItem {
  const { profile, analysis, currentPm25 } = ctx;
  return {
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
    assumptions:
      'Single-zone room mixing with closed exterior envelope during peak outdoor PM2.5 hours.',
    confidenceLevel: 'Moderate',
    limitations:
      'Actual indoor PM2.5 depends on window leakage, filter condition, and cooking intensity; verify with a physical indoor monitor where available.',
    priority: 'Medium',
  };
}

/**
 * Builds deterministic "Why This, Why Now?" recommendation cards grounded strictly in
 * validated forecast windows, commute emission math, and indoor source control.
 *
 * @param ctx - Pre-computed forecast window, ambient PM2.5, and commute context.
 * @returns Array of 2–3 structured {@link WhyThisWhyNowItem} cards.
 * @complexity Time: O(1), Space: O(1).
 */
export function buildFallbackWhyCards(ctx: FallbackCardsContext): WhyThisWhyNowItem[] {
  const cards: WhyThisWhyNowItem[] = [buildOutdoorCard(ctx)];
  const commuteCard = buildCommuteCard(ctx);
  if (commuteCard !== null) cards.push(commuteCard);
  cards.push(buildIndoorCard(ctx));
  return cards;
}
