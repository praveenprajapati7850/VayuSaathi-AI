/** Time conversion and forecast windowing constants (all durations in milliseconds unless noted). */
export const TIME_CONSTANTS = Object.freeze({
  MS_PER_SECOND: 1_000,
  MS_PER_MINUTE: 60_000,
  MS_PER_HOUR: 3_600_000,
  HOURS_PER_DAY: 24,
  MAX_FORECAST_POINTS_SCANNED: 48,
  CONTIGUITY_TOLERANCE_MS: 2 * 60_000,
  DEFAULT_RESOLUTION_MINUTES: 60,
  /** Maximum station observation age (6 hours) before flagging stale. */
  MAX_STATION_AGE_MS: 6 * 3_600_000,
  /** Default 24-hour forecast display horizon. */
  FORECAST_HORIZON_HOURS: 24,
});
