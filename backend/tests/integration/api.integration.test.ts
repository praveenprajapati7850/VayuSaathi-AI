import {
  AirQualitySnapshotSchema,
  HealthResponseSchema,
  LocationSearchResponseSchema,
  RoutineGenerationResponseSchema,
} from '@vayu/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestAppBundle } from '../fakes';

const VALID_ROUTINE_BODY = {
  location: {
    id: 'new-delhi',
    name: 'New Delhi',
    region: 'Delhi NCR',
    country: 'India',
    lat: 28.6139,
    lon: 77.209,
  },
  profile: {
    sensitivityGroups: ['general-adult'],
    commuteMode: 'metro-rail',
    commuteDistanceKm: 12,
    preferredOutdoorWindow: 'early-morning',
    cookingFuel: 'lpg',
    hasPurifier: true,
    language: 'en',
  },
};

describe('Backend Express API Integration (Supertest + DI Fakes)', () => {
  it('serves GET /api/health with security headers, X-Request-Id, and valid schema', async () => {
    const { app } = createTestAppBundle({ isProduction: true });
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBe('req-test-0001');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(HealthResponseSchema.safeParse(res.body).success).toBe(true);
  });

  it('propagates safe client X-Request-Id and enforces strict exact-origin CORS', async () => {
    const { app } = createTestAppBundle({
      allowedOrigins: ['https://vayu.example.com'],
    });

    const allowed = await request(app)
      .get('/api/health')
      .set('Origin', 'https://vayu.example.com')
      .set('X-Request-Id', 'client-trace-42');
    expect(allowed.status).toBe(200);
    expect(allowed.headers['x-request-id']).toBe('client-trace-42');
    expect(allowed.headers['access-control-allow-origin']).toBe(
      'https://vayu.example.com',
    );

    const preflight = await request(app)
      .options('/api/health')
      .set('Origin', 'https://vayu.example.com');
    expect(preflight.status).toBe(204);

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');
    expect(blocked.status).toBe(403);
    expect(blocked.body.error).toContain('Origin not permitted by CORS policy');
  });

  it('handles GET /api/locations/search happy path, empty query presets, and resilient fallback', async () => {
    const { app, geoProvider } = createTestAppBundle();

    const emptyRes = await request(app).get('/api/locations/search?q=');
    expect(emptyRes.status).toBe(200);
    expect(LocationSearchResponseSchema.safeParse(emptyRes.body).success).toBe(true);
    expect(emptyRes.body.presets.length).toBeGreaterThan(0);

    const searchRes = await request(app).get('/api/locations/search?q=Jaipur');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.results[0].name).toBe('Jaipur');

    // Geocoding failure degrades gracefully to preset matches
    geoProvider.shouldFailWith = new Error('Open-Meteo geocoding down');
    const fallbackRes = await request(app).get('/api/locations/search?q=Delhi');
    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.body.results[0].name).toBe('New Delhi');
  });

  it('handles GET /api/air-quality cache miss/hit/refresh, 400 validation, and 502 upstream errors', async () => {
    const { app, airProvider } = createTestAppBundle();

    const miss = await request(app).get(
      '/api/air-quality?lat=28.6139&lon=77.209&name=New+Delhi&region=Delhi+NCR',
    );
    expect(miss.status).toBe(200);
    expect(miss.body.cacheStatus).toBe('miss');
    expect(AirQualitySnapshotSchema.safeParse(miss.body).success).toBe(true);

    const hit = await request(app).get('/api/air-quality?lat=28.6139&lon=77.209');
    expect(hit.status).toBe(200);
    expect(hit.body.cacheStatus).toBe('hit');

    const refreshed = await request(app).get(
      '/api/air-quality?lat=28.6139&lon=77.209&refresh=1',
    );
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.cacheStatus).toBe('miss');

    const invalid = await request(app).get('/api/air-quality?lat=999&lon=77.209');
    expect(invalid.status).toBe(400);
    expect(invalid.body.error).toBeDefined();

    airProvider.shouldFailWith = new Error('upstream 503');
    const upstreamErr = await request(app).get(
      '/api/air-quality?lat=19.07&lon=72.87&refresh=1',
    );
    expect(upstreamErr.status).toBe(502);
    expect(upstreamErr.body.error).toContain(
      'could not be retrieved from upstream providers',
    );
  });

  it('handles POST /api/routine/generate (Gemini, invalid schema, timeout, unconfigured, 400, 413)', async () => {
    const bundle = createTestAppBundle({ routineTimeoutMs: 50 });

    const okRes = await request(bundle.app)
      .post('/api/routine/generate')
      .send(VALID_ROUTINE_BODY);
    expect(okRes.status).toBe(200);
    expect(okRes.body.generationMode).toBe('gemini-structured');
    expect(RoutineGenerationResponseSchema.safeParse(okRes.body).success).toBe(true);

    // Invalid schema output from Gemini gracefully degrades to deterministic fallback
    bundle.routineService.clearCache();
    bundle.routineGenerator.responseText = JSON.stringify({ broken: true });
    const schemaFallback = await request(bundle.app)
      .post('/api/routine/generate')
      .send(VALID_ROUTINE_BODY);
    expect(schemaFallback.status).toBe(200);
    expect(schemaFallback.body.generationMode).toBe('deterministic-fallback');
    expect(schemaFallback.body.fallbackReason).toContain('strict output schema');

    // Timeout gracefully degrades to deterministic fallback
    bundle.routineService.clearCache();
    bundle.routineGenerator.delayMs = 200;
    const timeoutFallback = await request(bundle.app)
      .post('/api/routine/generate')
      .send(VALID_ROUTINE_BODY);
    expect(timeoutFallback.status).toBe(200);
    expect(timeoutFallback.body.generationMode).toBe('deterministic-fallback');
    expect(timeoutFallback.body.fallbackReason).toContain('timed out');

    // Unconfigured Gemini falls back deterministically
    const unconfigured = createTestAppBundle({ geminiConfigured: false });
    const unconfRes = await request(unconfigured.app)
      .post('/api/routine/generate')
      .send(VALID_ROUTINE_BODY);
    expect(unconfRes.status).toBe(200);
    expect(unconfRes.body.generationMode).toBe('deterministic-fallback');
    expect(unconfRes.body.modelUsed).toBeNull();

    // Invalid request body -> 400
    const badReq = await request(bundle.app)
      .post('/api/routine/generate')
      .send({ location: { lat: 999 } });
    expect(badReq.status).toBe(400);

    // Oversized body (> 64kb) -> 413
    const hugeBody = {
      ...VALID_ROUTINE_BODY,
      profile: {
        ...VALID_ROUTINE_BODY.profile,
        customContext: 'x'.repeat(80_000),
      },
    };
    const tooLarge = await request(bundle.app)
      .post('/api/routine/generate')
      .send(hugeBody);
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.error).toContain('maximum allowed size');

    // Malformed JSON -> 400
    const badJson = await request(bundle.app)
      .post('/api/routine/generate')
      .set('Content-Type', 'application/json')
      .send('{bad-json');
    expect(badJson.status).toBe(400);
    expect(badJson.body.error).toContain('Malformed JSON');
  });

  it('enforces 429 rate limiting with X-RateLimit-* and Retry-After headers', async () => {
    const { app } = createTestAppBundle({ generalRateLimitMax: 2 });

    const r1 = await request(app).get('/api/health');
    expect(r1.status).toBe(200);
    expect(r1.headers['x-ratelimit-limit']).toBe('2');
    expect(r1.headers['x-ratelimit-remaining']).toBe('1');

    const r2 = await request(app).get('/api/health');
    expect(r2.status).toBe(200);

    const r3 = await request(app).get('/api/health');
    expect(r3.status).toBe(429);
    expect(r3.headers['retry-after']).toBeDefined();
    expect(r3.body.error).toContain('Rate limit exceeded');
  });
});
