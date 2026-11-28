import type {
  CookingFuelType,
  IndoorIntervention,
  VentilationHabit,
} from '../types/indoor';

/** Unit conversion and physical validation bounds for indoor CADR & scenario math. */
export const INDOOR_MODEL_CONSTANTS = Object.freeze({
  /** Cubic feet to cubic meters conversion factor (1 ft³ = 0.0283168 m³). */
  CUBIC_FEET_TO_M3: 0.0283168,
  /** Standard ASHRAE/AHAM target Air Changes per Hour for baseline filtration. */
  TARGET_ACH_BASELINE: 4,
  /** Elevated target ACH for Severe/Very Poor Indian winter episodes. */
  TARGET_ACH_HIGH_POLLUTION: 5,
  /** Natural particle deposition + exfiltration removal rate (h⁻¹). */
  NATURAL_REMOVAL_RATE_PER_HOUR: 0.6,
  /** Fraction of rated CADR considered adequate relative to baseline target. */
  ADEQUACY_THRESHOLD_RATIO: 0.9,
  MIN_DIMENSION_FT: 4,
  MAX_DIMENSION_FT: 150,
  MIN_HEIGHT_FT: 6,
  MAX_HEIGHT_FT: 30,
  MIN_CADR_M3H: 0,
  MAX_CADR_M3H: 5000,
  MAX_OUTDOOR_PM25: 2000,
});

/** Dimensionless outdoor-to-indoor PM2.5 infiltration factor per ventilation habit. */
export const VENTILATION_INFILTRATION_FACTORS: Readonly<
  Record<VentilationHabit, number>
> = Object.freeze({
  'closed-ac': 0.45,
  'exhaust-only': 0.65,
  'cross-ventilation': 0.85,
});

/** Illustrative indoor PM2.5 source increment (µg/m³) by primary cooking fuel. */
export const COOKING_PM25_CONTRIBUTIONS: Readonly<Record<CookingFuelType, number>> =
  Object.freeze({
    induction: 4,
    lpg: 14,
    'biomass-kerosene': 75,
  });

/** Curated low-cost and behavioral indoor air-quality interventions. */
export const LOW_COST_INDOOR_INTERVENTIONS: readonly IndoorIntervention[] = Object.freeze(
  [
    Object.freeze({
      id: 'kitchen-exhaust',
      title: 'Run kitchen chimney/exhaust during cooking + 15 min after',
      costTier: 'Zero Cost',
      expectedImpact:
        'Cuts cooking PM2.5 spikes by ~40–65% before particles spread to living rooms',
      whyItWorks:
        'Tadka, frying, and gas combustion release intense ultrafine PM2.5 bursts; local exhaust removes smoke at the source.',
      timingNote: 'Every cooking session, especially breakfast and dinner.',
    }),
    Object.freeze({
      id: 'timed-ventilation',
      title: 'Cross-ventilate strictly during the lowest forecast AQI trough',
      costTier: 'Zero Cost',
      expectedImpact:
        'Flushes indoor CO₂ & VOCs while avoiding peak morning/night inversion smog',
      whyItWorks:
        'Opening windows during afternoon dispersion troughs refreshes stale air without pulling peak inversion PM2.5 indoors.',
      timingNote: 'Check the Dashboard 24h forecast window before opening windows.',
    }),
    Object.freeze({
      id: 'damp-mopping',
      title: 'Damp-mop floors instead of dry broom sweeping',
      costTier: 'Zero Cost',
      expectedImpact: 'Prevents re-suspending coarse PM10 & road dust indoors',
      whyItWorks:
        'Dry brooms loft settled particulate matter back into the breathing zone for 30–60 minutes.',
      timingNote: 'Daily household cleaning routine.',
    }),
    Object.freeze({
      id: 'door-sealing',
      title: 'Seal exterior door/window gaps with silicone weatherstripping',
      costTier: 'Low Cost',
      expectedImpact:
        'Reduces outdoor PM2.5 infiltration by ~15–25% during Very Poor/Severe episodes',
      whyItWorks:
        'Minimizing uncontrolled leakage slows ambient haze entry and lets HEPA purifiers maintain lower steady-state levels.',
      timingNote: 'One-time setup before winter smog season.',
    }),
    Object.freeze({
      id: 'diy-cr-box',
      title: 'Build a MERV-13 / HEPA Corsi-Rosenthal box fan filter',
      costTier: 'Low Cost',
      expectedImpact:
        'Delivers ~250–400 m³/h effective CADR at a fraction of retail cost',
      whyItWorks:
        'A standard pedestal/box fan sealed to high-efficiency pleated filters moves large air volumes quietly.',
      timingNote: 'Ideal budget supplement for larger bedrooms or study rooms.',
    }),
    Object.freeze({
      id: 'hepa-purifier',
      title: 'Deploy a True HEPA (H13) purifier sized to ≥4–5 ACH',
      costTier: 'Moderate Cost',
      expectedImpact:
        'Can cut closed-room PM2.5 by ~60–80% when sized to room volume CADR',
      whyItWorks:
        'Continuous mechanical filtration captures ≥99.95% of 0.3 µm particles without emitting ozone (avoid ionizers).',
      timingNote: 'Run on medium/auto continuously during Poor–Severe days.',
    }),
  ],
);
