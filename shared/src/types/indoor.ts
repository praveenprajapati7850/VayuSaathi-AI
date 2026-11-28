/** Household cooking fuel categories for indoor PM2.5 source modeling. */
export type CookingFuelType = 'lpg' | 'induction' | 'biomass-kerosene';

/** Typical indoor ventilation mode used for infiltration factor modeling. */
export type VentilationHabit = 'closed-ac' | 'cross-ventilation' | 'exhaust-only';

/** Room geometry (feet) and indoor source parameters for CADR sizing and scenario modeling. */
export interface RoomInput {
  roomName: string;
  lengthFt: number;
  widthFt: number;
  heightFt: number;
  cookingFuel: CookingFuelType;
  ventilation: VentilationHabit;
  existingPurifierCadrM3h: number;
  outdoorPm25: number | null;
}

/** Deterministic HEPA CADR sizing result (m³/h) derived strictly from room volume and ACH. */
export interface CadrSizingResult {
  areaSqFt: number;
  volumeFt3: number;
  volumeM3: number;
  targetAchBaseline: number;
  targetAchHighPollution: number;
  requiredCadrBaselineM3h: number;
  requiredCadrHighPollutionM3h: number;
  currentAch: number;
  purifierAdequacy: 'Adequate' | 'Undersized' | 'None Installed';
}

/** Steady-state indoor PM2.5 mass-balance scenario (µg/m³), explicitly distinct from sensor readings. */
export interface IndoorConcentrationScenario {
  isModelledScenario: true;
  isSensorReading: false;
  outdoorReferencePm25: number;
  infiltrationFactorUsed: number;
  cookingContributionPm25: number;
  naturalRemovalRatePerHour: number;
  estimatedIndoorPm25: number;
  estimatedWithRecommendedPurifierPm25: number;
  disclaimer: string;
}

/** Combined CADR sizing result and optional modelled indoor concentration scenario. */
export interface CadrRecommendation {
  sizing: CadrSizingResult;
  concentrationScenario: IndoorConcentrationScenario | null;
  scenarioUnavailableReason: string | null;
  assumptions: string[];
}

/** Practical low-cost or behavioral indoor air-quality intervention item. */
export interface IndoorIntervention {
  id: string;
  title: string;
  costTier: 'Zero Cost' | 'Low Cost' | 'Moderate Cost';
  expectedImpact: string;
  whyItWorks: string;
  timingNote: string;
}
