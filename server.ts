import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  AirQualitySnapshot,
  HouseholdProfile,
  LocationPoint,
  RoutineGenerationResponse,
} from './src/types/vayu';
import {
  createCorsMiddleware,
  parseAllowedOrigins,
} from './server/middleware/cors';
import { safeErrorMiddleware } from './server/middleware/errorHandler';
import { createHelmetMiddleware } from './server/middleware/helmet';
import { createRateLimiter } from './server/middleware/rateLimit';
import {
  CoordinateQuerySchema,
  LocationSearchQuerySchema,
  RoutineRequestBodySchema,
} from './server/middleware/validators';
import {
  getAirQualityCacheStats,
  getAirQualityForLocation,
  PRESET_LOCATIONS,
  searchLocations,
} from './server/services/airQualityService';
import {
  generatePersonalizedRoutine,
  getRoutineCacheStats,
} from './server/services/geminiRoutineService';

const currentFilename = fileURLToPath(import.meta.url);
const currentDirname = path.dirname(currentFilename);

function asyncRoute(
  handler: (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => Promise<void>,
): express.RequestHandler {
  return (req, res, next) => {
    void handler(req, res, next).catch(next);
  };
}

const PORT = Number(process.env.PORT ?? 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

/**
 * Resolves Express's trust proxy setting explicitly based on deployment environment.
 * - Honors explicit TRUST_PROXY env ("0"/"false" disables; positive integer sets hop count).
 * - Automatically enables 1 trusted hop only when running inside Cloud Run / managed proxy
 *   (K_SERVICE or APP_URL configured). Defaults to false in direct local environments so
 *   untrusted X-Forwarded-For headers cannot spoof rate-limiting keys.
 */
export function resolveTrustProxySetting(
  env: NodeJS.ProcessEnv = process.env,
): boolean | number {
  const explicit = env.TRUST_PROXY?.trim().toLowerCase();
  if (explicit === '0' || explicit === 'false') {
    return false;
  }
  if (explicit === 'true') {
    return 1;
  }
  if (explicit && /^\d+$/.test(explicit)) {
    const hops = Number(explicit);
    return hops > 0 ? Math.min(hops, 5) : false;
  }
  const hasManagedProxy = Boolean(
    env.K_SERVICE ||
      (env.APP_URL && env.APP_URL !== 'MY_APP_URL' && env.APP_URL.startsWith('https://')),
  );
  return hasManagedProxy ? 1 : false;
}

export interface ApiAppDependencies {
  searchLocationsFn?: (query: string) => Promise<LocationPoint[]>;
  getAirQualityFn?: (
    location: LocationPoint,
    options?: { bypassCache?: boolean },
  ) => Promise<AirQualitySnapshot>;
  generateRoutineFn?: (
    snapshot: AirQualitySnapshot,
    profile: HouseholdProfile,
  ) => Promise<RoutineGenerationResponse>;
  allowedOrigins?: string[];
  generalRateLimitMax?: number;
  routineRateLimitMax?: number;
  isProduction?: boolean;
  trustProxy?: boolean | number;
}

export function createApiApp(deps: ApiAppDependencies = {}) {
  const app = express();
  const prodMode = deps.isProduction ?? IS_PRODUCTION;
  const trustProxy = deps.trustProxy ?? resolveTrustProxySetting();

  app.set('trust proxy', trustProxy);
  app.disable('x-powered-by');
  app.use(createHelmetMiddleware(prodMode));
  app.use(express.json({ limit: '64kb' }));

  const allowedOrigins =
    deps.allowedOrigins !== undefined
      ? parseAllowedOrigins(deps.allowedOrigins)
      : parseAllowedOrigins([
          process.env.ALLOWED_ORIGINS,
          process.env.APP_URL,
          !prodMode ? 'http://localhost:3000' : undefined,
          !prodMode ? 'http://127.0.0.1:3000' : undefined,
        ]);

  app.use('/api', createCorsMiddleware(allowedOrigins));
  app.use(
    '/api',
    createRateLimiter({
      windowMs: 60 * 1000,
      maxRequests: deps.generalRateLimitMax ?? 60,
    }),
  );

  const searchFn = deps.searchLocationsFn ?? searchLocations;
  const airQualityFn = deps.getAirQualityFn ?? getAirQualityForLocation;
  const routineFn = deps.generateRoutineFn ?? generatePersonalizedRoutine;

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'VayuSaathi AI',
      timestampIso: new Date().toISOString(),
      geminiConfigured: Boolean(
        process.env.GEMINI_API_KEY &&
          process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY',
      ),
      openAqConfigured: Boolean(process.env.OPENAQ_API_KEY),
      cache: {
        airQuality: getAirQualityCacheStats(),
        routine: getRoutineCacheStats(),
      },
    });
  });

  // Preset + geocoding search with strict Zod validation
  app.get(
    '/api/locations/search',
    asyncRoute(async (req, res) => {
      const parsed = LocationSearchQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid location search query.',
          issues: parsed.error.issues.map(
            (i) => `${i.path.join('.') || 'query'}: ${i.message}`,
          ),
        });
        return;
      }

      try {
        const results = await searchFn(parsed.data.q);
        res.json({ results, presets: PRESET_LOCATIONS });
      } catch {
        res.status(502).json({
          error:
            'Location search service is temporarily unavailable. Please choose a preset city or try again shortly.',
          presets: PRESET_LOCATIONS,
        });
      }
    }),
  );

  // Live/modelled air quality & forecast by coordinates
  app.get(
    '/api/air-quality',
    asyncRoute(async (req, res) => {
      const parsed = CoordinateQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid coordinates or query parameters.',
          issues: parsed.error.issues.map(
            (i) => `${i.path.join('.') || 'query'}: ${i.message}`,
          ),
        });
        return;
      }

      const { lat, lon, name, region, country, refresh } = parsed.data;
      const bypassCache = refresh === '1' || refresh === 'true';

      try {
        const snapshot = await airQualityFn(
          {
            id: `coord-${lat.toFixed(3)}-${lon.toFixed(3)}`,
            name: name ?? `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`,
            region: region ?? '',
            country: country ?? '',
            lat,
            lon,
          },
          { bypassCache },
        );
        res.json(snapshot);
      } catch {
        res.status(502).json({
          error:
            'Air-quality forecast data could not be retrieved from upstream providers right now. Please retry shortly.',
        });
      }
    }),
  );

  // Server-side grounded Gemini routine + Why This, Why Now?
  app.post(
    '/api/routine/generate',
    createRateLimiter({
      windowMs: 60 * 1000,
      maxRequests: deps.routineRateLimitMax ?? 15,
    }),
    asyncRoute(async (req, res) => {
      const parsed = RoutineRequestBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid household profile or location payload.',
          issues: parsed.error.issues.map(
            (i) => `${i.path.join('.') || 'body'}: ${i.message}`,
          ),
        });
        return;
      }

      try {
        const snapshot = await airQualityFn(parsed.data.location);
        const result = await routineFn(snapshot, parsed.data.profile);
        res.json(result);
      } catch {
        res.status(502).json({
          error:
            'Unable to prepare a personalized routine because upstream air-quality data could not be loaded. Please try again.',
        });
      }
    }),
  );

  // Terminal safe error middleware (JSON syntax errors, payload limits, unexpected errors)
  app.use(safeErrorMiddleware);

  return app;
}

async function startServer() {
  const app = createApiApp();

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(currentDirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VayuSaathi AI server listening on http://0.0.0.0:${PORT}`);
  });
}

const isDirectRun =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(currentFilename);

if (isDirectRun) {
  startServer().catch((err) => {
    console.error('Failed to start VayuSaathi AI server:', err);
    process.exit(1);
  });
}
