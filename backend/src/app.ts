import express from 'express';
import { loadEnvConfig, type BackendEnvConfig } from './config/env';
import { createCorsMiddleware, parseAllowedOrigins } from './middleware/cors';
import { createErrorHandler } from './middleware/errorHandler';
import { createHelmetMiddleware } from './middleware/helmet';
import { createRateLimitMiddleware } from './middleware/rateLimit';
import { createRequestIdMiddleware } from './middleware/requestId';
import { createGeminiRoutineGenerator } from './providers/gemini.provider';
import { createOpenAqProvider } from './providers/openAq.provider';
import { createOpenMeteoProvider } from './providers/openMeteo.provider';
import {
  createAirQualityRouter,
  createHealthRouter,
  createRoutineRouter,
} from './routes';
import { createAirQualityService } from './services/airQualityService';
import { createRoutineService } from './services/routineService';
import type { AppDependencies } from './types/deps';
import { systemClock } from './utils/clock';
import { createLogger } from './utils/logger';

const JSON_BODY_LIMIT = '64kb';
const GENERAL_RATE_LIMIT_WINDOW_MS = 60_000;
const DEFAULT_GENERAL_RATE_LIMIT_MAX = 60;

/**
 * Pure Express 5 application factory with zero module-level side effects on import.
 * Wires request correlation IDs, Helmet CSP, strict exact-origin CORS, bounded O(1)
 * sliding-window rate limiting, resource routers, and the safe error handler.
 *
 * @param deps - Fully injected services, logger, clock, and security policy settings.
 * @returns Configured Express application instance.
 */
export function createApp(deps: AppDependencies): express.Express {
  const app = express();

  app.set('trust proxy', deps.trustProxy);
  app.disable('x-powered-by');
  app.use(createRequestIdMiddleware(deps.generateRequestId));
  app.use(createHelmetMiddleware(deps.isProduction));
  app.use(express.json({ limit: JSON_BODY_LIMIT }));

  const generalLimiter =
    deps.rateLimiter ??
    createRateLimitMiddleware({
      windowMs: GENERAL_RATE_LIMIT_WINDOW_MS,
      maxRequests: deps.generalRateLimitMax ?? DEFAULT_GENERAL_RATE_LIMIT_MAX,
      clock: deps.clock,
    });

  app.use('/api', createCorsMiddleware(deps.allowedOrigins));
  app.use('/api', generalLimiter);

  app.use(
    '/api',
    createHealthRouter({
      airQualityService: deps.airQualityService,
      routineService: deps.routineService,
      clock: deps.clock,
      geminiConfigured: deps.geminiConfigured,
      openAqConfigured: deps.openAqConfigured,
    }),
  );
  app.use('/api', createAirQualityRouter(deps.airQualityService));
  app.use(
    '/api',
    createRoutineRouter({
      airQualityService: deps.airQualityService,
      routineService: deps.routineService,
      clock: deps.clock,
      ...(deps.routineRateLimitMax !== undefined
        ? { routineRateLimitMax: deps.routineRateLimitMax }
        : {}),
      ...(deps.routineRateLimiter !== undefined
        ? { routineRateLimiter: deps.routineRateLimiter }
        : {}),
    }),
  );

  app.use(createErrorHandler(deps.logger));
  return app;
}

/**
 * Composes production/serverless dependencies from validated {@link BackendEnvConfig}
 * and returns a ready-to-serve Express application with zero Vite imports.
 *
 * @param env - Optional pre-validated environment configuration.
 * @returns Configured Express application and its structured logger.
 */
export function createDefaultApp(env: BackendEnvConfig = loadEnvConfig()): {
  app: express.Express;
  logger: ReturnType<typeof createLogger>;
  env: BackendEnvConfig;
} {
  const clock = systemClock;
  const logger = createLogger({ minLevel: env.logLevel, clock });
  const openMeteo = createOpenMeteoProvider();
  const openAq = createOpenAqProvider({ apiKey: env.openAqApiKey, clock });
  const gemini = createGeminiRoutineGenerator({ apiKey: env.geminiApiKey });

  const airQualityService = createAirQualityService({
    airQualityProvider: openMeteo,
    geocodingProvider: openMeteo,
    stationProvider: openAq,
    clock,
  });
  const routineService = createRoutineService({ generator: gemini, clock });

  const allowedOrigins = parseAllowedOrigins([
    env.allowedOriginsRaw,
    env.appUrl,
    env.vercelUrlOrigin,
    env.vercelProdOrigin,
    !env.isProduction ? 'http://localhost:3000' : undefined,
    !env.isProduction ? 'http://127.0.0.1:3000' : undefined,
  ]);

  const app = createApp({
    airQualityService,
    routineService,
    logger,
    clock,
    geminiConfigured: gemini.isConfigured,
    openAqConfigured: openAq.isConfigured,
    isProduction: env.isProduction,
    trustProxy: env.trustProxy,
    allowedOrigins,
  });

  return { app, logger, env };
}

export { loadEnvConfig, type BackendEnvConfig } from './config/env';
export type { AppDependencies } from './types/deps';
