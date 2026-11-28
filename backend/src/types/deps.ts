import type { RateLimitMiddleware } from '../middleware/rateLimit';
import type { AirQualityService } from '../services/airQualityService';
import type { RoutineService } from '../services/routineService';
import type { Clock } from '../utils/clock';
import type { StructuredLogger } from '../utils/logger';

/**
 * Explicit dependency container injected into {@link createApp}.
 * Eliminates hidden module-level singletons so every unit and integration test runs in
 * complete isolation with deterministic fakes and fake clocks.
 */
export interface AppDependencies {
  readonly airQualityService: AirQualityService;
  readonly routineService: RoutineService;
  readonly logger: StructuredLogger;
  readonly clock: Clock;
  readonly geminiConfigured: boolean;
  readonly openAqConfigured: boolean;
  readonly isProduction: boolean;
  readonly trustProxy: boolean | number;
  readonly allowedOrigins: readonly string[];
  readonly generalRateLimitMax?: number;
  readonly routineRateLimitMax?: number;
  readonly rateLimiter?: RateLimitMiddleware;
  readonly routineRateLimiter?: RateLimitMiddleware;
  readonly generateRequestId?: () => string;
}
