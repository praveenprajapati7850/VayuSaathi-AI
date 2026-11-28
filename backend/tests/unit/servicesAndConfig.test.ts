import { describe, expect, it, vi } from 'vitest';
import { createDefaultApp } from '../../src/app';
import { loadEnvConfig, resolveTrustProxySetting } from '../../src/config/env';
import { createGeminiRoutineGenerator } from '../../src/providers/gemini.provider';
import {
  convertCoUgToMg,
  fetchWithTimeout,
  isTimestampStale,
  roundToOne,
} from '../../src/providers/httpClient';
import { createOpenAqProvider } from '../../src/providers/openAq.provider';
import { createOpenMeteoProvider } from '../../src/providers/openMeteo.provider';
import { createAirQualityService } from '../../src/services/airQualityService';
import {
  buildGroundedFacts,
  extractValidAmbientPm25,
  formatDataFreshnessNote,
  sanitizeFreeText,
  sanitizeGeminiErrorReason,
} from '../../src/services/routineFacts';
import { buildDeterministicFallbackPlan } from '../../src/services/routineFallbackBuilder';
import {
  buildRoutineCacheKey,
  createRoutineService,
} from '../../src/services/routineService';
import { systemClock } from '../../src/utils/clock';
import {
  badRequestError,
  HttpError,
  upstreamUnavailableError,
} from '../../src/utils/httpError';
import { createLogger, sanitizeLogMeta } from '../../src/utils/logger';
import {
  buildSampleAirResponse,
  buildSampleWeatherResponse,
  FakeAirQualityProvider,
  FakeClock,
  FakeGeocodingProvider,
  FakeRoutineGenerator,
  FakeStationProvider,
} from '../fakes';

describe('Env Config, Logger, Clock & HttpError', () => {
  it('validates backend env config, placeholders, and trust proxy resolution', () => {
    expect(resolveTrustProxySetting({})).toBe(false);
    expect(resolveTrustProxySetting({ TRUST_PROXY: '0' })).toBe(false);
    expect(resolveTrustProxySetting({ TRUST_PROXY: 'false' })).toBe(false);
    expect(resolveTrustProxySetting({ TRUST_PROXY: 'true' })).toBe(1);
    expect(resolveTrustProxySetting({ TRUST_PROXY: '2' })).toBe(2);
    expect(resolveTrustProxySetting({ TRUST_PROXY: '99' })).toBe(5);
    expect(resolveTrustProxySetting({ TRUST_PROXY: '00' })).toBe(false);
    expect(resolveTrustProxySetting({ VERCEL: '1' })).toBe(1);
    expect(resolveTrustProxySetting({ APP_URL: 'https://vayu.example.com' })).toBe(1);

    const cfg = loadEnvConfig({
      NODE_ENV: 'production',
      PORT: '4000',
      LOG_LEVEL: 'warn',
      GEMINI_API_KEY: 'MY_GEMINI_API_KEY',
      APP_URL: 'MY_APP_URL',
      OPENAQ_API_KEY: 'real-openaq-key',
      VERCEL: '1',
      VERCEL_URL: 'preview.vercel.app',
      VERCEL_PROJECT_PRODUCTION_URL: 'vayu.vercel.app',
    });
    expect(cfg.isProduction).toBe(true);
    expect(cfg.port).toBe(4000);
    expect(cfg.geminiApiKey).toBeNull();
    expect(cfg.appUrl).toBeNull();
    expect(cfg.openAqApiKey).toBe('real-openaq-key');
    expect(cfg.vercelUrlOrigin).toBe('https://preview.vercel.app');
    expect(cfg.vercelProdOrigin).toBe('https://vayu.vercel.app');

    expect(() => loadEnvConfig({ PORT: '99999' })).toThrow(
      /Invalid backend environment configuration/,
    );
    expect(systemClock.nowMs()).toBeGreaterThan(0);
    expect(systemClock.nowIso()).toContain('T');

    const defaultAppBundle = createDefaultApp(loadEnvConfig({ NODE_ENV: 'test' }));
    expect(defaultAppBundle.app).toBeDefined();
  });

  it('redacts secrets in logger metadata, filters levels, supports child bindings, and guards HttpError', () => {
    const out: string[] = [];
    const errOut: string[] = [];
    const clock = new FakeClock();
    const logger = createLogger({
      minLevel: 'info',
      clock,
      writeStdout: (l) => out.push(l),
      writeStderr: (l) => errOut.push(l),
    });

    logger.debug('suppressed');
    logger.info('started', {
      apiKey: 'secret-value',
      note: 'AIzaSyA12345678901234567890',
      count: 3,
      ok: true,
      err: new TypeError('bad'),
      ignoredObj: { nested: 1 },
    });
    const child = logger.child({ requestId: 'req-1' });
    child.warn('warning-msg');
    child.error('error-msg');

    expect(out).toHaveLength(1);
    expect(out[0]).toContain('[REDACTED]');
    expect(out[0]).toContain('[REDACTED_KEY]');
    expect(errOut).toHaveLength(2);
    expect(errOut[0]).toContain('req-1');
    expect(sanitizeLogMeta(undefined)).toBeUndefined();

    const httpErr = badRequestError('Invalid input', ['lat: required']);
    expect(httpErr).toBeInstanceOf(HttpError);
    expect(httpErr.statusCode).toBe(400);
    expect(httpErr.issues).toEqual(['lat: required']);
    const upstreamErr = upstreamUnavailableError('Gateway down', { presets: [] });
    expect(upstreamErr.statusCode).toBe(502);
    expect(upstreamErr.extraPayload).toEqual({ presets: [] });
  });
});

describe('HTTP Client & External Providers (Mocked Fetch, Zero Network)', () => {
  it('converts units, detects stale timestamps, and executes fetchWithTimeout', async () => {
    const clock = new FakeClock('2026-11-28T12:00:00Z');
    expect(roundToOne(12.36)).toBe(12.4);
    expect(roundToOne(null)).toBeNull();
    expect(convertCoUgToMg(1250)).toBe(1.25);
    expect(convertCoUgToMg(-1)).toBeNull();
    expect(isTimestampStale(null, undefined, clock)).toBe(true);
    expect(isTimestampStale('not-a-date', undefined, clock)).toBe(true);
    expect(isTimestampStale('2026-11-28T11:00:00Z', undefined, clock)).toBe(false);
    expect(isTimestampStale('2026-11-28T01:00:00Z', undefined, clock)).toBe(true);

    const fakeFetch: typeof fetch = vi.fn(async () => new Response('{"ok":true}'));
    const res = await fetchWithTimeout(
      'https://example.test',
      1000,
      { 'X-A': '1' },
      fakeFetch,
    );
    expect(res.ok).toBe(true);
  });

  it('parses Open-Meteo geocoding + air/weather and handles upstream errors cleanly', async () => {
    const airBody = buildSampleAirResponse();
    const weatherBody = buildSampleWeatherResponse();
    const fakeFetch: typeof fetch = vi.fn(async (input) => {
      const url = String(input);
      if (url.includes('geocoding-api')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                id: 101,
                name: 'Jaipur',
                admin1: 'Rajasthan',
                country: 'India',
                latitude: 26.9124,
                longitude: 75.7873,
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('air-quality-api')) {
        return new Response(JSON.stringify(airBody), { status: 200 });
      }
      return new Response(JSON.stringify(weatherBody), { status: 200 });
    });

    const provider = createOpenMeteoProvider(fakeFetch);
    const locs = await provider.searchLocations('Jaipur');
    expect(locs[0]?.name).toBe('Jaipur');

    const bundle = await provider.fetchAirAndWeather(28.6, 77.2);
    expect(bundle.airParsed.hourly.time.length).toBe(30);
    expect(bundle.weatherParsed?.current?.temperature_2m).toBe(22.4);

    // Weather failure degrades gracefully to null; air failure throws
    const airOnlyFetch: typeof fetch = vi.fn(async (input) => {
      if (String(input).includes('air-quality-api')) {
        return new Response(JSON.stringify(airBody), { status: 200 });
      }
      return new Response('err', { status: 503 });
    });
    const degraded = await createOpenMeteoProvider(airOnlyFetch).fetchAirAndWeather(
      28.6,
      77.2,
    );
    expect(degraded.weatherParsed).toBeNull();

    const failingFetch: typeof fetch = vi.fn(
      async () => new Response('bad', { status: 502 }),
    );
    await expect(
      createOpenMeteoProvider(failingFetch).searchLocations('Jaipur'),
    ).rejects.toThrow(/Geocoding provider returned HTTP 502/);
    await expect(
      createOpenMeteoProvider(failingFetch).fetchAirAndWeather(28.6, 77.2),
    ).rejects.toThrow(/Upstream air-quality service error \(HTTP 502\)/);

    const badSchemaFetch: typeof fetch = vi.fn(
      async () => new Response(JSON.stringify({ invalid: true }), { status: 200 }),
    );
    await expect(
      createOpenMeteoProvider(badSchemaFetch).fetchAirAndWeather(28.6, 77.2),
    ).rejects.toThrow(/hourly/);
  });

  it('parses OpenAQ v3 station snapshots, unit conversions, staleness, and failure tolerance', async () => {
    const clock = new FakeClock('2026-11-28T12:00:00Z');
    expect(
      await createOpenAqProvider({ apiKey: null, clock }).tryFetchStation(28.6, 77.2),
    ).toBeNull();

    const okFetch: typeof fetch = vi.fn(async (input) => {
      const url = String(input);
      if (url.includes('/latest')) {
        return new Response(
          JSON.stringify({
            results: [
              { value: 88.4, parameter: { name: 'pm25', units: 'µg/m³' } },
              { value: 140.2, parameter: { name: 'pm10', units: 'µg/m³' } },
              { value: 42, parameter: { name: 'no2', units: 'µg/m³' } },
              { value: 12, parameter: { name: 'so2', units: 'µg/m³' } },
              { value: 55, parameter: { name: 'o3', units: 'µg/m³' } },
              {
                value: 1100,
                parameter: { name: 'co', units: 'µg/m³' },
                datetime: { utc: '2026-11-28T11:30:00Z' },
              },
              { value: -5, parameter: { name: 'pm25' } },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          results: [{ id: 9, name: 'Mandir Marg', distance: 2500 }],
        }),
        { status: 200 },
      );
    });

    const reading = await createOpenAqProvider({
      apiKey: 'test-key',
      fetchFn: okFetch,
      clock,
    }).tryFetchStation(28.6, 77.2);
    expect(reading?.stationName).toBe('Mandir Marg');
    expect(reading?.distanceKm).toBe(2.5);
    expect(reading?.coMgM3).toBe(1.1);
    expect(reading?.isStale).toBe(false);

    // Unconfigured Gemini generator returns undefined cleanly
    const unconfiguredGemini = createGeminiRoutineGenerator({ apiKey: null });
    expect(unconfiguredGemini.isConfigured).toBe(false);
    expect(
      await unconfiguredGemini.generateStructuredJson({
        prompt: 'p',
        systemInstruction: 's',
        abortSignal: new AbortController().signal,
      }),
    ).toBeUndefined();
  });
});

describe('AirQualityService & RoutineService Edge Cases', () => {
  it('merges fresh OpenAQ snapshots, preserves cache hit/miss/refresh, and handles routine fallbacks', async () => {
    const clock = new FakeClock('2026-11-28T06:00:00Z');
    const airProvider = new FakeAirQualityProvider();
    const geoProvider = new FakeGeocodingProvider();
    const stationProvider = new FakeStationProvider(
      {
        stationName: 'RK Puram',
        distanceKm: 1.8,
        lastUpdatedIso: '2026-11-28T05:30:00Z',
        isStale: false,
        pm25: 112,
        pm10: 195,
        no2: 45,
        so2: 15,
        o3: 32,
        coMgM3: 1.2,
      },
      true,
    );

    const airService = createAirQualityService({
      airQualityProvider: airProvider,
      geocodingProvider: geoProvider,
      stationProvider,
      clock,
    });

    const loc = {
      id: 'delhi',
      name: 'New Delhi',
      region: 'Delhi NCR',
      country: 'India',
      lat: 28.6139,
      lon: 77.209,
    };

    const first = await airService.getAirQualityForLocation(loc);
    expect(first.cacheStatus).toBe('miss');
    expect(first.sourceLabel).toContain('OpenAQ Sensor Snapshot');
    expect(first.stationDetails?.stationName).toBe('RK Puram');
    expect(first.cpcb.classificationBasis).toBe('indicative-modelled-estimate');

    const second = await airService.getAirQualityForLocation(loc);
    expect(second.cacheStatus).toBe('hit');
    expect(airProvider.calls).toBe(1);

    const refreshed = await airService.getAirQualityForLocation(loc, {
      bypassCache: true,
    });
    expect(refreshed.cacheStatus).toBe('miss');
    expect(airProvider.calls).toBe(2);

    expect((await airService.searchLocations('')).length).toBeGreaterThan(0);
    expect((await airService.searchLocations('Jaipur'))[0]?.name).toBe('Jaipur');
    // Cached geocode hit
    expect((await airService.searchLocations('Jaipur'))[0]?.name).toBe('Jaipur');
    // Geocoding failure gracefully falls back to PrefixTrie & substring presets
    geoProvider.shouldFailWith = new Error('geo down');
    expect((await airService.searchLocations('Del'))[0]?.name).toBe('New Delhi');
    expect((await airService.searchLocations('lhi'))[0]?.name).toBe('New Delhi');
    airService.clearCache();

    // Routine facts, error sanitizers, fallback builder, and cache key determinism
    expect(sanitizeFreeText('hello\u0000<script>`{}`\u202e world', 50)).toBe(
      'hello script world',
    );
    expect(sanitizeFreeText(undefined)).toBe('');
    expect(extractValidAmbientPm25(first)).toBe(112);
    expect(formatDataFreshnessNote(first, clock)).toContain('Updated <1 min ago');
    clock.advanceMs(5 * 60_000);
    expect(formatDataFreshnessNote(first, clock)).toContain('Updated 5 min ago');
    expect(
      formatDataFreshnessNote({ ...first, fetchedAtIso: 'invalid-date' }, clock),
    ).toContain(first.sourceLabel);

    expect(sanitizeGeminiErrorReason(new Error('timeout'))).toContain('timed out');
    expect(sanitizeGeminiErrorReason(new Error('429 quota'))).toContain('rate-limited');
    expect(sanitizeGeminiErrorReason(new Error('503 overloaded'))).toContain(
      'high demand',
    );
    expect(sanitizeGeminiErrorReason(new Error('401 api_key'))).toContain(
      'not currently authorized',
    );
    expect(sanitizeGeminiErrorReason(new Error('invalid json'))).toContain(
      'unexpected format',
    );
    expect(sanitizeGeminiErrorReason(new Error('other'))).toContain(
      'temporarily unavailable',
    );

    const profile = {
      sensitivityGroups: ['children' as const, 'asthma-respiratory' as const],
      commuteMode: 'metro-rail' as const,
      commuteDistanceKm: 10,
      preferredOutdoorWindow: 'early-morning' as const,
      cookingFuel: 'lpg' as const,
      hasPurifier: false,
      language: 'en' as const,
      customContext: 'School run at 7:30am',
    };

    const keyA = buildRoutineCacheKey(first, profile, 'model-a');
    const keyB = buildRoutineCacheKey(
      first,
      { ...profile, sensitivityGroups: ['asthma-respiratory', 'children'] },
      'model-a',
    );
    expect(keyA).toBe(keyB);

    const fallback = buildDeterministicFallbackPlan(first, profile);
    expect(fallback.whyThisWhyNowCards.length).toBeGreaterThanOrEqual(2);
    expect(fallback.scheduleSlots.length).toBe(3);

    const generator = new FakeRoutineGenerator(true);
    const routineService = createRoutineService({ generator, clock });
    const generated = await routineService.generateRoutine(first, profile);
    expect(generated.generationMode).toBe('gemini-structured');
    expect(
      buildGroundedFacts(
        first,
        {
          hasLowerExposureOutdoorWindow: false,
          appliedAqiThreshold: 100,
          sensitivityAdjusted: true,
          bestWindow: null,
          worstWindow: null,
          allWindows: [],
          peakHourLabel: null,
          cleanestHourLabel: null,
          detectedResolutionMinutes: 60,
          dataQualityWarnings: [],
          pollutantConflictNote: null,
          medicalSafetyDisclaimer: 'd',
          summaryReason: 's',
        },
        null,
        clock,
      ).ambientPm25Available,
    ).toBe(false);

    // Cache hit on second call
    await routineService.generateRoutine(first, profile);
    expect(generator.calls).toBe(1);

    // Bypass cache + empty response triggers fallback
    generator.responseText = '   ';
    const emptyFallback = await routineService.generateRoutine(first, profile, {
      bypassCache: true,
    });
    expect(emptyFallback.generationMode).toBe('deterministic-fallback');
    routineService.clearCache();
    expect(routineService.getCacheStats().size).toBe(0);
  });
});
