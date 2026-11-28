/**
 * Public facade for VayuSaathi AI's pure, zero-DOM, zero-React computation engines.
 * Every underlying module is side-effect free and validates inputs strictly.
 */

export {
  CPCB_POLLUTANT_SPECS,
  buildPollutantMeasurement,
  categoryFromCpcbAqi,
  computeAveragedConcentration,
  computeCpcbAqi,
  computeCpcbSubIndex,
  computeCpcbSubIndexDetailed,
  getCpcbHealthAdvisory,
  isOfficialMeasuredPollutant,
  type AveragedObservationResult,
  type SubIndexComputation,
} from './compute/cpcb';

export {
  analyzeForecastActivityWindows,
  type ActivityWindowOptions,
} from './compute/activityWindows';

export {
  CADR_TARGET_ACH,
  FT3_TO_M3,
  INDOOR_MODEL_BOUNDS,
  calculateCadrSizing,
  validateRoomInput,
} from './compute/indoorCadr';

export {
  INDOOR_SCENARIO_ASSUMPTIONS,
  calculateRoomCadr,
  estimateIndoorConcentrationScenario,
  recommendIndoorInterventions,
} from './compute/indoorScenario';

export {
  CO2_ACCOUNTING_BOUNDARY,
  COMMUTE_MODEL_BOUNDS,
  DOCUMENTED_EMISSION_FACTORS,
  TRANSPORT_MODE_SPECS,
  calculateTripCo2Kg,
  validateCommuteDistance,
  type ModeEmissionSpec,
} from './compute/commuteEmissions';

export {
  DEFAULT_COMMUTE_ASSUMPTIONS,
  calculateCommuteRow,
  compareAllCommuteModes,
  validateAmbientPm25,
  type CommuteAssumptionOverrides,
} from './compute/particulateExposure';

export { simulateWhatIfCommute } from './compute/impactComparison';

export { assessAtmosphericStagnation } from './compute/stagnation';
