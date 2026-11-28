import type { LocationPoint, PersonalizedPlanResult } from '@vayu/shared';
import { createApp } from '../../src/app';
import type {
  AirQualityProvider,
  GeocodingProvider,
  OpenAqStationReading,
  OpenMeteoAirResponse,
  OpenMeteoWeatherResponse,
  RoutineGenerator,
  RoutineGeneratorRequest,
  StationProvider,
} from '../../src/providers/types';
import { createAirQualityService } from '../../src/services/airQualityService';
import { createRoutineService } from '../../src/services/routineService';
import type { Clock } from '../../src/utils/clock';
import { createLogger, type StructuredLogger } from '../../src/utils/logger';

/** Deterministic controllable clock for testing TTLs, rate limits, and freshness. */
export class FakeClock implements Clock {
  private currentMs: number;

  constructor(initialIso = '2026-11-28T06:00:00.000Z') {
    this.currentMs = Date.parse(initialIso);
  }

  nowMs(): number {
    return this.currentMs;
  }

  nowIso(): string {
    return new Date(this.currentMs).toISOString();
  }

  advanceMs(deltaMs: number): void {
    this.currentMs += deltaMs;
  }
}

/** Captures structured JSON log entries in memory without writing to stdout/stderr. */
export function createMemoryLogger(clock: Clock = new FakeClock()): {
  logger: StructuredLogger;
  stdout: string[];
  stderr: string[];
} {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const logger = createLogger({
    minLevel: 'debug',
    clock,
    writeStdout: (line) => stdout.push(line),
    writeStderr: (line) => stderr.push(line),
  });
  return { logger, stdout, stderr };
}

/** Builds a valid 30-hour Open-Meteo air response anchored at `startIso`. */
export function buildSampleAirResponse(
  startIso = '2026-11-28T00:00:00.000Z',
  pm25Base = 75,
): OpenMeteoAirResponse {
  const startMs = Date.parse(startIso);
  const hours = 30;
  const time: string[] = [];
  const pm2_5: number[] = [];
  const pm10: number[] = [];
  const no2: number[] = [];
  const so2: number[] = [];
  const co: number[] = [];
  const o3: number[] = [];

  for (let i = 0; i < hours; i++) {
    const iso = new Date(startMs + i * 3_600_000).toISOString().slice(0, 16);
    time.push(iso);
    const wave = i >= 12 && i <= 15 ? -30 : i >= 20 ? 60 : 0;
    pm2_5.push(Math.max(10, pm25Base + wave));
    pm10.push(Math.max(20, pm25Base * 1.6 + wave));
    no2.push(38);
    so2.push(14);
    co.push(850);
    o3.push(48);
  }

  return {
    timezone: 'Asia/Kolkata',
    current: {
      time: time[6] ?? startIso,
      pm2_5: pm25Base,
      pm10: pm25Base * 1.6,
      nitrogen_dioxide: 38,
      sulphur_dioxide: 14,
      carbon_monoxide: 850,
      ozone: 48,
    },
    hourly: {
      time,
      pm2_5,
      pm10,
      nitrogen_dioxide: no2,
      sulphur_dioxide: so2,
      carbon_monoxide: co,
      ozone: o3,
    },
  };
}

/** Builds a matching 30-hour Open-Meteo weather response. */
export function buildSampleWeatherResponse(
  startIso = '2026-11-28T00:00:00.000Z',
): OpenMeteoWeatherResponse {
  const startMs = Date.parse(startIso);
  const time: string[] = [];
  const temperature_2m: number[] = [];
  const relative_humidity_2m: number[] = [];
  const wind_speed_10m: number[] = [];

  for (let i = 0; i < 30; i++) {
    time.push(new Date(startMs + i * 3_600_000).toISOString().slice(0, 16));
    temperature_2m.push(16 + (i % 12));
    relative_humidity_2m.push(55);
    wind_speed_10m.push(7.5);
  }

  return {
    current: {
      temperature_2m: 22.4,
      relative_humidity_2m: 58,
      apparent_temperature: 23.1,
      wind_speed_10m: 7.5,
    },
    hourly: { time, temperature_2m, relative_humidity_2m, wind_speed_10m },
  };
}

/** Builds a schema-valid personalized routine plan for fake Gemini responses. */
export function buildValidPlan(): PersonalizedPlanResult {
  return {
    headline: 'Shift outdoor errands to 12:00–14:00 lower-exposure window',
    language: 'en',
    cautionNotice: 'Informational forecast guidance only — not medical advice.',
    whyThisWhyNowCards: [
      {
        id: 'outdoor-timing',
        actionTitle: 'Schedule errands during 12:00–14:00',
        whyThis: 'Lower composite CPCB AQI reduces inhaled PM2.5.',
        whyNow: 'Afternoon dispersion lowers modelled PM2.5.',
        whatIsImpact: 'Up to 35% lower exposure versus evening peak.',
        evidenceBasis: 'Open-Meteo CAMS 24-hour forecast',
        householdFit: 'General adult household',
        assumptions: 'Hourly gridded forecast model',
        confidenceLevel: 'Moderate',
        limitations: 'Modelled estimate, not a regulatory ground monitor.',
        priority: 'High',
      },
      {
        id: 'commute-shift',
        actionTitle: 'Prefer Metro Rail over solo car',
        whyThis: 'Lower operational CO₂ and enclosed cabin filtration.',
        whyNow: 'Consistent across daily 10 km commute.',
        whatIsImpact: 'Cuts operational CO₂ by over 75% per trip.',
        evidenceBasis: 'Documented passenger-km emission factors',
        householdFit: 'Daily urban commuter',
        assumptions: 'Standard occupancy and speed assumptions',
        confidenceLevel: 'High',
        limitations: 'Modeled microenvironment factor.',
        priority: 'Medium',
      },
    ],
    scheduleSlots: [
      {
        timeWindow: '07:00 – 09:00',
        activity: 'Indoor morning routine',
        guidance: 'Keep exterior windows closed during morning inversion.',
        exposureNote: 'Indicative AQI elevated',
        indoorOutdoor: 'Indoor',
      },
      {
        timeWindow: '12:00 – 14:00',
        activity: 'Primary outdoor errands',
        guidance: 'Lowest forecast window of the day.',
        exposureNote: '35% lower than evening peak',
        indoorOutdoor: 'Outdoor',
      },
      {
        timeWindow: '18:00 – 20:00',
        activity: 'Commute & indoor filtration',
        guidance: 'Use enclosed transit and kitchen exhaust.',
        exposureNote: 'Peak buildup period',
        indoorOutdoor: 'Transit',
      },
    ],
    indoorPriorityTip: 'Run kitchen exhaust during LPG cooking and for 15 minutes after.',
    commutePriorityTip: 'Compare Metro Rail vs solo petrol car in the What-If Simulator.',
  };
}

/** Deterministic in-memory air-quality provider fake. */
export class FakeAirQualityProvider implements AirQualityProvider {
  calls = 0;
  shouldFailWith: Error | null = null;
  includeWeather = true;
  pm25Base = 75;

  async fetchAirAndWeather(): Promise<{
    airParsed: OpenMeteoAirResponse;
    weatherParsed: OpenMeteoWeatherResponse | null;
  }> {
    this.calls += 1;
    if (this.shouldFailWith) throw this.shouldFailWith;
    return {
      airParsed: buildSampleAirResponse(undefined, this.pm25Base),
      weatherParsed: this.includeWeather ? buildSampleWeatherResponse() : null,
    };
  }
}

/** Deterministic in-memory geocoding provider fake. */
export class FakeGeocodingProvider implements GeocodingProvider {
  calls = 0;
  shouldFailWith: Error | null = null;
  results: LocationPoint[] = [
    {
      id: 'jaipur-in',
      name: 'Jaipur',
      region: 'Rajasthan',
      country: 'India',
      lat: 26.9124,
      lon: 75.7873,
    },
  ];

  async searchLocations(): Promise<LocationPoint[]> {
    this.calls += 1;
    if (this.shouldFailWith) throw this.shouldFailWith;
    return this.results;
  }
}

/** Deterministic in-memory OpenAQ station provider fake. */
export class FakeStationProvider implements StationProvider {
  isConfigured: boolean;
  reading: OpenAqStationReading | null;

  constructor(reading: OpenAqStationReading | null = null, configured = false) {
    this.reading = reading;
    this.isConfigured = configured;
  }

  async tryFetchStation(): Promise<OpenAqStationReading | null> {
    return this.reading;
  }
}

/** Deterministic in-memory Gemini routine generator fake. */
export class FakeRoutineGenerator implements RoutineGenerator {
  isConfigured: boolean;
  modelName = 'gemini-fake-test';
  calls = 0;
  responseText: string | undefined = JSON.stringify(buildValidPlan());
  shouldFailWith: Error | null = null;
  delayMs = 0;

  constructor(configured = true) {
    this.isConfigured = configured;
  }

  async generateStructuredJson(
    request: RoutineGeneratorRequest,
  ): Promise<string | undefined> {
    this.calls += 1;
    if (this.delayMs > 0) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, this.delayMs);
        request.abortSignal.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(new Error('Request aborted due to timeout'));
        });
      });
    }
    if (this.shouldFailWith) throw this.shouldFailWith;
    return this.responseText;
  }
}

/** Creates an isolated Express app wired exclusively to in-memory fakes. */
export function createTestAppBundle(options?: {
  geminiConfigured?: boolean;
  openAqReading?: OpenAqStationReading | null;
  generalRateLimitMax?: number;
  routineRateLimitMax?: number;
  allowedOrigins?: readonly string[];
  isProduction?: boolean;
  routineTimeoutMs?: number;
}) {
  const clock = new FakeClock();
  const { logger, stdout, stderr } = createMemoryLogger(clock);
  const airProvider = new FakeAirQualityProvider();
  const geoProvider = new FakeGeocodingProvider();
  const stationProvider = new FakeStationProvider(
    options?.openAqReading ?? null,
    Boolean(options?.openAqReading),
  );
  const routineGenerator = new FakeRoutineGenerator(options?.geminiConfigured ?? true);

  const airQualityService = createAirQualityService({
    airQualityProvider: airProvider,
    geocodingProvider: geoProvider,
    stationProvider,
    clock,
  });
  const routineService = createRoutineService({
    generator: routineGenerator,
    clock,
    timeoutMs: options?.routineTimeoutMs ?? 5_000,
  });

  const app = createApp({
    airQualityService,
    routineService,
    logger,
    clock,
    geminiConfigured: routineGenerator.isConfigured,
    openAqConfigured: stationProvider.isConfigured,
    isProduction: options?.isProduction ?? false,
    trustProxy: false,
    allowedOrigins: options?.allowedOrigins ?? ['http://localhost:3000'],
    ...(options?.generalRateLimitMax !== undefined
      ? { generalRateLimitMax: options.generalRateLimitMax }
      : {}),
    ...(options?.routineRateLimitMax !== undefined
      ? { routineRateLimitMax: options.routineRateLimitMax }
      : {}),
    generateRequestId: () => 'req-test-0001',
  });

  return {
    app,
    clock,
    logger,
    stdout,
    stderr,
    airProvider,
    geoProvider,
    stationProvider,
    routineGenerator,
    airQualityService,
    routineService,
  };
}
