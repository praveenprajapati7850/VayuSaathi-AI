import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import {
  createCorsMiddleware,
  normalizeExactOrigin,
  parseAllowedOrigins,
} from '../../src/middleware/cors';
import { createErrorHandler } from '../../src/middleware/errorHandler';
import { createRateLimitMiddleware } from '../../src/middleware/rateLimit';
import { createOpenAqProvider } from '../../src/providers/openAq.provider';
import { formatHourLabel } from '../../src/services/hourlyForecastBuilder';
import { buildDeterministicFallbackPlan } from '../../src/services/routineFallbackBuilder';
import { createRoutineService } from '../../src/services/routineService';
import { assembleAirQualitySnapshot } from '../../src/services/snapshotBuilder';
import { createMutableClock } from '../../src/utils/clock';
import { createLogger } from '../../src/utils/logger';
import {
  buildSampleAirResponse,
  buildSampleWeatherResponse,
  createMemoryLogger,
  FakeClock,
  FakeRoutineGenerator,
} from '../fakes';

describe('Middleware & Utility Edge Branches', () => {
  it('validates exact origins, OPTIONS without Origin, same-origin Host, and malformed Origin', async () => {
    expect(normalizeExactOrigin('')).toBeNull();
    expect(normalizeExactOrigin('https://*.example.com')).toBeNull();
    expect(normalizeExactOrigin('ftp://example.com')).toBeNull();
    expect(normalizeExactOrigin('https://user:pass@example.com')).toBeNull();
    expect(normalizeExactOrigin('https://example.com/path')).toBeNull();
    expect(normalizeExactOrigin('https://example.com/?a=1')).toBeNull();
    expect(normalizeExactOrigin('https://example.com/#h')).toBeNull();
    expect(normalizeExactOrigin('not-a-url')).toBeNull();
    expect(normalizeExactOrigin('https://example.com/')).toBe('https://example.com');
    expect(parseAllowedOrigins([null, undefined, 'https://a.test, bad'])).toEqual([
      'https://a.test',
    ]);

    const app = express();
    app.set('trust proxy', 1);
    const rateLimiter = createRateLimitMiddleware({ windowMs: 60_000, maxRequests: 10 });
    app.use(createCorsMiddleware([]));
    app.use(rateLimiter);
    app.get('/ok', (_req, res) => res.json({ ok: true }));
    app.get('/boom-err', () => {
      throw new Error('boom');
    });
    app.get('/boom-str', () => {
      throw 'non-error-failure';
    });
    app.get('/headers-sent', (_req, res, next) => {
      res.status(200).json({ sent: true });
      next(new Error('after-sent'));
    });
    app.use(createErrorHandler(createMemoryLogger().logger));

    expect((await request(app).options('/ok')).status).toBe(204);
    expect(
      (await request(app).get('/ok').set('Origin', 'not-a-valid-origin')).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .get('/ok')
          .set('Host', 'app.local')
          .set('Origin', 'https://app.local')
      ).status,
    ).toBe(200);
    expect(rateLimiter.getBucketCount()).toBeGreaterThanOrEqual(1);

    const errRes = await request(app).get('/boom-err');
    expect(errRes.status).toBe(500);
    const strRes = await request(app).get('/boom-str');
    expect(strRes.status).toBe(500);
    const sentRes = await request(app).get('/headers-sent');
    expect(sentRes.status).toBe(200);
  });

  it('exercises createMutableClock and default stdout/stderr logger writers', () => {
    const mutable = createMutableClock(1_700_000_000_000);
    expect(mutable.nowMs()).toBe(1_700_000_000_000);
    expect(mutable.nowIso()).toContain('2023');
    mutable.advance(5_000);
    expect(mutable.nowMs()).toBe(1_700_000_005_000);
    mutable.set(1_700_000_100_000);
    expect(mutable.nowMs()).toBe(1_700_000_100_000);

    const stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const defaultLogger = createLogger({ minLevel: 'debug' });
    defaultLogger.debug('d');
    defaultLogger.warn('w');
    expect(stdoutSpy).toHaveBeenCalled();
    expect(stderrSpy).toHaveBeenCalled();
    stdoutSpy.mockRestore();
    stderrSpy.mockRestore();
  });
});

describe('OpenAQ Provider, Snapshot Builder & Fallback Edge Branches', () => {
  it('handles every OpenAQ failure/empty/mg-unit branch gracefully', async () => {
    const clock = new FakeClock('2026-11-28T12:00:00Z');
    const runWith = (fn: typeof fetch) =>
      createOpenAqProvider({ apiKey: 'k', fetchFn: fn, clock }).tryFetchStation(
        28.6,
        77.2,
      );

    expect(
      await runWith(vi.fn(async () => new Response('err', { status: 500 }))),
    ).toBeNull();
    expect(
      await runWith(vi.fn(async () => new Response(JSON.stringify({ results: [] })))),
    ).toBeNull();
    expect(
      await runWith(
        vi.fn(async (input) =>
          String(input).includes('/latest')
            ? new Response('err', { status: 503 })
            : new Response(JSON.stringify({ results: [{ id: 1 }] })),
        ),
      ),
    ).toBeNull();
    expect(
      await runWith(
        vi.fn(async (input) =>
          String(input).includes('/latest')
            ? new Response(JSON.stringify({ results: 'bad' }))
            : new Response(JSON.stringify({ results: [{ id: 1 }] })),
        ),
      ),
    ).toBeNull();
    expect(
      await runWith(
        vi.fn(async (input) =>
          String(input).includes('/latest')
            ? new Response(JSON.stringify({ results: [] }))
            : new Response(JSON.stringify({ results: [{ id: 1 }] })),
        ),
      ),
    ).toBeNull();
    expect(
      await runWith(
        vi.fn(async () => {
          throw new Error('network down');
        }),
      ),
    ).toBeNull();

    // CO already in mg/m³ + fallback station name + missing distance
    const mgReading = await runWith(
      vi.fn(async (input) =>
        String(input).includes('/latest')
          ? new Response(
              JSON.stringify({
                results: [
                  {
                    value: 1.456,
                    parameter: { name: 'co', units: 'mg/m³' },
                    datetime: { utc: '2026-11-28T11:45:00Z' },
                  },
                ],
              }),
            )
          : new Response(JSON.stringify({ results: [{ id: 77 }] })),
      ),
    );
    expect(mgReading?.stationName).toBe('OpenAQ Station #77');
    expect(mgReading?.distanceKm).toBeNull();
    expect(mgReading?.coMgM3).toBe(1.46);
  });

  it('covers stale OpenAQ exclusion, missing hourly values, and all fallback card/prompt variants', async () => {
    expect(formatHourLabel('invalid-stamp')).toBe('invalid-stamp');
    expect(formatHourLabel('2026-11-28T00:00')).toBe('12:00 AM');
    expect(formatHourLabel('2026-11-28T12:00')).toBe('12:00 PM');

    const clock = new FakeClock('2026-11-28T06:00:00Z');
    const air = buildSampleAirResponse();
    const weather = buildSampleWeatherResponse();
    const loc = {
      id: 'delhi',
      name: 'New Delhi',
      region: 'Delhi NCR',
      country: 'India',
      lat: 28.6139,
      lon: 77.209,
    };

    // Stale station triggers staleDataWarnings and falls back to model
    const staleSnap = assembleAirQualitySnapshot({
      location: loc,
      airParsed: air,
      weatherParsed: weather,
      openAqStation: {
        stationName: 'Old Sensor',
        distanceKm: 2,
        lastUpdatedIso: '2026-11-27T00:00:00Z',
        isStale: true,
        pm25: 90,
        pm10: null,
        no2: null,
        so2: null,
        o3: null,
        coMgM3: null,
      },
      clock,
    });
    expect(staleSnap.staleDataWarnings).toHaveLength(1);

    // Sparse air payload with null hourly values -> Insufficient Data hours + missing weather
    const emptySnap = assembleAirQualitySnapshot({
      location: loc,
      airParsed: {
        timezone: undefined,
        hourly: {
          time: ['2026-11-28T06:00'],
          pm2_5: [null],
          pm10: [null],
          nitrogen_dioxide: [null],
          sulphur_dioxide: [null],
          ozone: [null],
          carbon_monoxide: [null],
        },
      },
      weatherParsed: null,
      openAqStation: null,
      clock,
    });
    expect(emptySnap.hourlyForecast[0]?.category).toBe('Insufficient Data');
    expect(emptySnap.cpcb.aqi).toBeNull();

    // Insufficient forecast data fallback + car commute switch + biomass fuel + Hindi prompt
    const biomassProfile = {
      sensitivityGroups: ['general-adult' as const],
      commuteMode: 'solo-petrol-car' as const,
      commuteDistanceKm: 15,
      preferredOutdoorWindow: 'evening' as const,
      cookingFuel: 'biomass-kerosene' as const,
      hasPurifier: false,
      language: 'hi' as const,
    };
    const emptyPlan = buildDeterministicFallbackPlan(emptySnap, biomassProfile);
    expect(emptyPlan.whyThisWhyNowCards[0]?.id).toBe('insufficient-forecast-data');
    expect(emptyPlan.whyThisWhyNowCards[1]?.id).toBe('commute-switch');
    expect(emptyPlan.headline).toContain('Insufficient live air-quality data');

    // High-pollution snapshot where every contiguous window exceeds threshold -> indoor-shift
    const severeSnap = {
      ...staleSnap,
      hourlyForecast: staleSnap.hourlyForecast.map((pt) => ({
        ...pt,
        pm25: 220,
        estimatedAqi: 380,
        category: 'Very Poor' as const,
      })),
    };
    const purifierProfile = {
      sensitivityGroups: ['children' as const],
      commuteMode: 'solo-petrol-car' as const,
      commuteDistanceKm: 15,
      preferredOutdoorWindow: 'early-morning' as const,
      cookingFuel: 'lpg' as const,
      hasPurifier: true,
      language: 'en' as const,
      customContext: 'Morning school bus',
    };
    const indoorPlan = buildDeterministicFallbackPlan(severeSnap, purifierProfile);
    expect(indoorPlan.whyThisWhyNowCards[0]?.id).toBe('indoor-shift');
    expect(indoorPlan.whyThisWhyNowCards[1]?.priority).toBe('High');
    expect(indoorPlan.indoorPriorityTip).toContain('4–5 ACH');

    // Non-sensitive high-pollution indoor shift
    const adultIndoorPlan = buildDeterministicFallbackPlan(severeSnap, {
      ...purifierProfile,
      sensitivityGroups: ['general-adult'],
    });
    expect(adultIndoorPlan.whyThisWhyNowCards[0]?.id).toBe('indoor-shift');

    // Prompt builder via RoutineService with Hindi language + custom context
    const gen = new FakeRoutineGenerator(true);
    const svc = createRoutineService({ generator: gen, clock });
    const hiRes = await svc.generateRoutine(staleSnap, {
      ...biomassProfile,
      customContext: 'Morning commute',
    });
    expect(hiRes.generationMode).toBe('gemini-structured');
  });
});
