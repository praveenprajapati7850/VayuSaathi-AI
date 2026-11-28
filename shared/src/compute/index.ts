export { atIndex } from './arrayAccess';
export {
  analyzeForecastActivityWindows,
  type ActivityWindowOptions,
} from './activityWindows';
export {
  validateAndNormalizeForecastSeries,
  type ParsedForecastPoint,
  type ValidatedForecastSeries,
} from './activityWindowSeries';
export {
  buildContiguousActivityWindows,
  buildPollutantConflictNote,
} from './slidingActivityWindows';
export { calculateTripCo2Kg, validateCommuteDistance } from './commuteEmissions';
export {
  buildPollutantMeasurement,
  computeCpcbAqi,
  type BuildPollutantOptions,
} from './cpcbAggregator';
export {
  categoryFromCpcbAqi,
  computeCpcbSubIndex,
  computeCpcbSubIndexDetailed,
  findBreakpointSegmentBinarySearch,
  healthAdvisoryForCpcbCategory,
  type DetailedSubIndexResult,
} from './cpcbSubIndex';
export { simulateWhatIfModeShift } from './impactComparison';
export { calculateDeterministicCadrSizing, validateRoomDimensions } from './indoorCadr';
export {
  calculateCadrRecommendation,
  calculateIndoorConcentrationScenario,
} from './indoorScenario';
export { BinaryHeap, selectTopK } from './minHeap';
export { computeSlidingWindowMax, computeSlidingWindowMin } from './monotonicDeque';
export {
  calculateModeCommuteMetrics,
  compareAllCommuteModes,
  validateAmbientPm25,
} from './particulateExposure';
export { PrefixTrie } from './prefixTrie';
export {
  computeAveragedConcentration,
  computeRollingAverages,
  type RollingAverageEvaluation,
} from './rollingAverage';
export {
  indexSeriesByTimestamp,
  mergeSortedTimeSeries,
  type TimestampedRecord,
} from './seriesMerge';
export { assessAtmosphericStagnation } from './stagnation';
