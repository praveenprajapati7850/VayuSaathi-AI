export type {
  ActivitySuitability,
  ActivityWindow,
  ActivityWindowAnalysis,
  AtmosphericStagnationAssessment,
  StagnationRiskLevel,
} from './activity';
export type {
  AirQualitySnapshot,
  AqiClassificationBasis,
  CpcbAqiResult,
  CpcbCategory,
  DataSourceKind,
  HourlyAirQualityPoint,
  LocationPoint,
  ObservationBasis,
  PollutantConcentration,
  PollutantKey,
  PollutantSubIndex,
  StationDetails,
  WeatherContext,
} from './air';
export type {
  CommuteComparisonRow,
  ModeAssumptionSpec,
  ModeEmissionSpec,
  TransportModeId,
  WhatIfScenarioInput,
  WhatIfScenarioResult,
} from './commute';
export type {
  CadrRecommendation,
  CadrSizingResult,
  CookingFuelType,
  IndoorConcentrationScenario,
  IndoorIntervention,
  RoomInput,
  VentilationHabit,
} from './indoor';
export type {
  HouseholdPledge,
  HouseholdProfile,
  NavTabId,
  PledgeCategory,
  PreferredOutdoorWindow,
  SensitivityGroup,
  SupportedLanguage,
} from './profile';
export { err, isErr, isOk, ok, type Result } from './result';
export type {
  ConfidenceLevel,
  PersonalizedPlanResult,
  RoutineGenerationResponse,
  RoutineGroundedFacts,
  RoutineScheduleSlot,
  WhyThisWhyNowItem,
} from './routine';
