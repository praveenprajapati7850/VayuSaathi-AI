import type {
  CadrRecommendation,
  CadrSizingResult,
  CookingFuelType,
  IndoorConcentrationScenario,
  IndoorIntervention,
  RoomInput,
  VentilationHabit,
} from '../../types/vayu';
import {
  CADR_TARGET_ACH,
  calculateCadrSizing,
  FT3_TO_M3,
  validateRoomInput,
} from './indoorCadr';

export const INDOOR_SCENARIO_ASSUMPTIONS = {
  infiltrationByVentilation: {
    'closed-ac': 0.55,
    'exhaust-only': 0.68,
    'cross-ventilation': 0.85,
  } as Record<VentilationHabit, number>,
  cookingContributionPm25: {
    induction: 4,
    lpg: 12,
    'biomass-kerosene': 48,
  } as Record<CookingFuelType, number>,
  /** Natural indoor particle deposition + passive exfiltration rate (h⁻¹) */
  naturalRemovalRatePerHour: 1.4,
  targetAchBaseline: CADR_TARGET_ACH.baseline,
  targetAchHighPollution: CADR_TARGET_ACH.highPollution,
} as const;

/**
 * Modelled single-zone steady-state indoor PM2.5 scenario calculator.
 * Explicitly returns null when outdoorPm25 is null (never fabricates ambient pollution).
 */
export function estimateIndoorConcentrationScenario(
  input: RoomInput,
  sizing: CadrSizingResult,
): IndoorConcentrationScenario | null {
  validateRoomInput(input);
  if (input.outdoorPm25 === null) {
    return null;
  }

  const { naturalRemovalRatePerHour, targetAchHighPollution } =
    INDOOR_SCENARIO_ASSUMPTIONS;
  const infiltrationFactorUsed =
    INDOOR_SCENARIO_ASSUMPTIONS.infiltrationByVentilation[input.ventilation];
  const cookingContributionPm25 =
    INDOOR_SCENARIO_ASSUMPTIONS.cookingContributionPm25[input.cookingFuel];

  const baselineIndoor =
    input.outdoorPm25 * infiltrationFactorUsed + cookingContributionPm25;

  const currentIndoor =
    input.existingPurifierCadrM3h > 0
      ? baselineIndoor *
        (naturalRemovalRatePerHour / (naturalRemovalRatePerHour + sizing.currentAch))
      : baselineIndoor;

  const recommendedIndoor =
    baselineIndoor *
    (naturalRemovalRatePerHour / (naturalRemovalRatePerHour + targetAchHighPollution));

  return {
    isModelledScenario: true,
    isSensorReading: false,
    outdoorReferencePm25: Math.round(input.outdoorPm25 * 10) / 10,
    infiltrationFactorUsed,
    cookingContributionPm25,
    naturalRemovalRatePerHour,
    estimatedIndoorPm25: Math.round(currentIndoor * 10) / 10,
    estimatedWithRecommendedPurifierPm25: Math.round(recommendedIndoor * 10) / 10,
    disclaimer:
      'Modelled single-zone scenario estimate — NOT a live indoor air-quality sensor measurement. Actual indoor PM2.5 varies with building leakage, occupancy, and cooking duration.',
  };
}

/**
 * Combined room CADR recommendation preserving strict separation between deterministic
 * CADR sizing and the modelled concentration scenario.
 */
export function calculateRoomCadr(input: RoomInput): CadrRecommendation {
  const sizing = calculateCadrSizing(input);
  const { targetAchBaseline, targetAchHighPollution, naturalRemovalRatePerHour } =
    INDOOR_SCENARIO_ASSUMPTIONS;

  const assumptions: string[] = [
    `CADR sizing formula: Volume (m³) = L × W × H × ${FT3_TO_M3.toFixed(6)}; Required CADR (m³/h) = Volume × Target ACH (${targetAchBaseline} ACH baseline, ${targetAchHighPollution} ACH high-pollution).`,
    'Assumes single-room well-mixed air with doors and windows closed during active HEPA filtration.',
    'HEPA mechanical filtration targets particulate matter (PM2.5/PM10); gaseous pollutants (NO₂, VOCs, O₃) require dedicated activated carbon media.',
  ];

  const concentrationScenario = estimateIndoorConcentrationScenario(input, sizing);

  if (!concentrationScenario) {
    return {
      sizing,
      concentrationScenario: null,
      scenarioUnavailableReason:
        'Outdoor PM2.5 is unavailable for this location, so an indoor PM2.5 concentration scenario cannot be estimated. Room CADR sizing above remains valid.',
      assumptions,
    };
  }

  assumptions.push(
    `Scenario parameters (illustrative literature defaults, not sensor measurements): infiltration ratio ${concentrationScenario.infiltrationFactorUsed} for "${input.ventilation}", time-averaged cooking increment +${concentrationScenario.cookingContributionPm25} µg/m³ for "${input.cookingFuel}", and natural deposition/leakage k = ${naturalRemovalRatePerHour} h⁻¹.`,
  );

  return {
    sizing,
    concentrationScenario,
    scenarioUnavailableReason: null,
    assumptions,
  };
}

export function recommendIndoorInterventions(
  input: RoomInput,
  cleanestWindowLabel: string | null,
): IndoorIntervention[] {
  const interventions: IndoorIntervention[] = [
    {
      id: 'timed-ventilation',
      title: cleanestWindowLabel
        ? `Restrict natural cross-ventilation to lower-forecast hour (${cleanestWindowLabel})`
        : 'Time cross-ventilation strictly to lower-AQI forecast hours',
      costTier: 'Zero Cost',
      expectedImpact:
        'Limits outdoor particulate ingress during high-pollution periods while still refreshing indoor CO₂ when ambient air improves.',
      whyItWorks:
        'Opening windows during stagnant peak-pollution hours rapidly equilibrates indoor air with elevated outdoor PM2.5.',
      timingNote: cleanestWindowLabel
        ? `Lower-exposure forecast hour: ${cleanestWindowLabel}`
        : 'Verify hourly forecast before opening windows.',
    },
    {
      id: 'wet-mopping',
      title: 'Replace dry sweeping and dusting with damp microfiber mopping',
      costTier: 'Zero Cost',
      expectedImpact:
        'Avoids mechanical resuspension of settled coarse dust (PM10) back into indoor breathing zones.',
      whyItWorks:
        'Dry brooming re-aerosolizes settled particulate matter whereas damp wiping traps particles physically.',
      timingNote: 'Daily morning or post-cooking routine.',
    },
  ];

  if (input.cookingFuel === 'biomass-kerosene') {
    interventions.push({
      id: 'clean-cooking-transition',
      title:
        'Transition away from indoor biomass/kerosene or isolate and vent cooking smoke outdoors',
      costTier: 'Moderate Cost',
      expectedImpact:
        'Removes a major indoor combustion source of fine particulate matter and carbon monoxide.',
      whyItWorks:
        'Solid fuels and kerosene release dense fine particle and CO plumes directly into living spaces; vented LPG or electric induction substantially reduces indoor combustion load.',
      timingNote: 'High-priority household source control.',
    });
  } else if (input.cookingFuel === 'lpg') {
    interventions.push({
      id: 'kitchen-exhaust-lids',
      title: 'Run kitchen chimney/exhaust fan and cover pots while cooking on LPG',
      costTier: 'Zero Cost',
      expectedImpact:
        'Captures combustion NO₂ and frying aerosols at the stove before they disperse into adjacent rooms.',
      whyItWorks:
        'Gas burners emit NO₂ and high-heat cooking generates fine aerosols that linger indoors when unvented.',
      timingNote: 'During active cooking + 10 minutes after turning off burners.',
    });
  }

  interventions.push({
    id: 'door-seals',
    title: 'Seal primary window and balcony door gaps with foam weatherstripping',
    costTier: 'Low Cost',
    expectedImpact:
      'Reduces uncontrolled outdoor air leakage during Poor/Severe ambient episodes and improves HEPA purifier effectiveness.',
    whyItWorks:
      'Lower envelope infiltration prevents polluted outdoor air from diluting filtered indoor spaces.',
    timingNote: 'One-time low-cost home sealing step.',
  });

  return interventions;
}
