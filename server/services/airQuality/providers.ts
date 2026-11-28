import { z } from 'zod';
import type { LocationPoint } from '../../../src/types/vayu';

export const MAX_STATION_AGE_MS = 6 * 60 * 60 * 1000; // 6 hours

export const PRESET_LOCATIONS: LocationPoint[] = [
  {
    id: 'delhi-in',
    name: 'New Delhi',
    region: 'Delhi NCR',
    country: 'India',
    lat: 28.6139,
    lon: 77.209,
    timezone: 'Asia/Kolkata',
  },
  {
    id: 'mumbai-in',
    name: 'Mumbai',
    region: 'Maharashtra',
    country: 'India',
    lat: 19.076,
    lon: 72.8777,
    timezone: 'Asia/Kolkata',
  },
  {
    id: 'bengaluru-in',
    name: 'Bengaluru',
    region: 'Karnataka',
    country: 'India',
    lat: 12.9716,
    lon: 77.5946,
    timezone: 'Asia/Kolkata',
  },
  {
    id: 'pune-in',
    name: 'Pune',
    region: 'Maharashtra',
    country: 'India',
    lat: 18.5204,
    lon: 73.8567,
    timezone: 'Asia/Kolkata',
  },
  {
    id: 'kolkata-in',
    name: 'Kolkata',
    region: 'West Bengal',
    country: 'India',
    lat: 22.5726,
    lon: 88.3639,
    timezone: 'Asia/Kolkata',
  },
  {
    id: 'chennai-in',
    name: 'Chennai',
    region: 'Tamil Nadu',
    country: 'India',
    lat: 13.0827,
    lon: 80.2707,
    timezone: 'Asia/Kolkata',
  },
  {
    id: 'hyderabad-in',
    name: 'Hyderabad',
    region: 'Telangana',
    country: 'India',
    lat: 17.385,
    lon: 78.4867,
    timezone: 'Asia/Kolkata',
  },
  {
    id: 'ahmedabad-in',
    name: 'Ahmedabad',
    region: 'Gujarat',
    country: 'India',
    lat: 23.0225,
    lon: 72.5714,
    timezone: 'Asia/Kolkata',
  },
];

export const OpenMeteoAirResponseSchema = z.object({
  timezone: z.string().optional(),
  current: z
    .object({
      time: z.string(),
      pm2_5: z.number().nullable().optional(),
      pm10: z.number().nullable().optional(),
      nitrogen_dioxide: z.number().nullable().optional(),
      sulphur_dioxide: z.number().nullable().optional(),
      carbon_monoxide: z.number().nullable().optional(),
      ozone: z.number().nullable().optional(),
    })
    .optional(),
  hourly: z.object({
    time: z.array(z.string()),
    pm2_5: z.array(z.number().nullable()).optional(),
    pm10: z.array(z.number().nullable()).optional(),
    nitrogen_dioxide: z.array(z.number().nullable()).optional(),
    sulphur_dioxide: z.array(z.number().nullable()).optional(),
    carbon_monoxide: z.array(z.number().nullable()).optional(),
    ozone: z.array(z.number().nullable()).optional(),
  }),
});
export type OpenMeteoAirResponse = z.infer<typeof OpenMeteoAirResponseSchema>;

export const OpenMeteoWeatherResponseSchema = z.object({
  current: z
    .object({
      temperature_2m: z.number().nullable().optional(),
      relative_humidity_2m: z.number().nullable().optional(),
      apparent_temperature: z.number().nullable().optional(),
      wind_speed_10m: z.number().nullable().optional(),
    })
    .optional(),
  hourly: z
    .object({
      time: z.array(z.string()),
      temperature_2m: z.array(z.number().nullable()).optional(),
      relative_humidity_2m: z.array(z.number().nullable()).optional(),
      wind_speed_10m: z.array(z.number().nullable()).optional(),
    })
    .optional(),
});
export type OpenMeteoWeatherResponse = z.infer<typeof OpenMeteoWeatherResponseSchema>;

export const OpenMeteoGeocodeSchema = z.object({
  results: z
    .array(
      z.object({
        id: z.number(),
        name: z.string(),
        admin1: z.string().optional(),
        country: z.string().optional(),
        latitude: z.number(),
        longitude: z.number(),
        timezone: z.string().optional(),
      }),
    )
    .optional(),
});

const OpenAqLocationsSchema = z.object({
  results: z
    .array(
      z.object({
        id: z.number(),
        name: z.string().optional(),
        distance: z.number().optional(),
        datetimeLast: z.object({ utc: z.string().optional() }).optional(),
      }),
    )
    .optional(),
});

const OpenAqLatestSchema = z.object({
  results: z
    .array(
      z.object({
        value: z.number().optional(),
        parameter: z
          .object({
            name: z.string().optional(),
            units: z.string().optional(),
          })
          .optional(),
        datetime: z.object({ utc: z.string().optional() }).optional(),
      }),
    )
    .optional(),
});

export interface OpenAqStationReading {
  stationName: string;
  distanceKm: number | null;
  lastUpdatedIso: string | null;
  isStale: boolean;
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  so2: number | null;
  o3: number | null;
  coMgM3: number | null;
}

export function roundToOne(val: number | null | undefined): number | null {
  if (val === null || val === undefined || !Number.isFinite(val)) return null;
  return Math.round(val * 10) / 10;
}

export function convertCoUgToMg(coUgM3: number | null | undefined): number | null {
  if (coUgM3 === null || coUgM3 === undefined || !Number.isFinite(coUgM3)) return null;
  return Math.round((coUgM3 / 1000) * 100) / 100;
}

export function isTimestampStale(
  isoString: string | null | undefined,
  maxAgeMs = MAX_STATION_AGE_MS,
  nowMs = Date.now(),
): boolean {
  if (!isoString) return true;
  const parsed = Date.parse(isoString);
  if (!Number.isFinite(parsed)) return true;
  return nowMs - parsed > maxAgeMs;
}

export async function fetchWithTimeout(
  url: string,
  timeoutMs = 7000,
  headers?: Record<string, string>,
  fetchFn: typeof fetch = fetch,
): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...headers,
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchOpenMeteoGeocoding(
  cleanQuery: string,
  fetchFn: typeof fetch = fetch,
): Promise<LocationPoint[]> {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', cleanQuery);
  url.searchParams.set('count', '8');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const response = await fetchWithTimeout(url.toString(), 6000, undefined, fetchFn);
  if (!response.ok) {
    throw new Error(`Geocoding provider returned HTTP ${response.status}`);
  }
  const raw: unknown = await response.json();
  const parsed = OpenMeteoGeocodeSchema.parse(raw);

  return (parsed.results ?? []).map((item) => ({
    id: `om-${item.id}`,
    name: item.name,
    region: item.admin1 ?? '',
    country: item.country ?? '',
    lat: item.latitude,
    lon: item.longitude,
    timezone: item.timezone ?? 'auto',
  }));
}

export async function fetchOpenMeteoAirAndWeather(
  lat: number,
  lon: number,
  fetchFn: typeof fetch = fetch,
): Promise<{
  airParsed: OpenMeteoAirResponse;
  weatherParsed: OpenMeteoWeatherResponse | null;
}> {
  const airUrl = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  airUrl.searchParams.set('latitude', String(lat));
  airUrl.searchParams.set('longitude', String(lon));
  airUrl.searchParams.set(
    'current',
    'pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone',
  );
  airUrl.searchParams.set(
    'hourly',
    'pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone',
  );
  airUrl.searchParams.set('past_days', '1');
  airUrl.searchParams.set('forecast_days', '2');
  airUrl.searchParams.set('timezone', 'auto');

  const weatherUrl = new URL('https://api.open-meteo.com/v1/forecast');
  weatherUrl.searchParams.set('latitude', String(lat));
  weatherUrl.searchParams.set('longitude', String(lon));
  weatherUrl.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m',
  );
  weatherUrl.searchParams.set(
    'hourly',
    'temperature_2m,relative_humidity_2m,wind_speed_10m',
  );
  weatherUrl.searchParams.set('past_days', '1');
  weatherUrl.searchParams.set('forecast_days', '2');
  weatherUrl.searchParams.set('timezone', 'auto');

  const [airRes, weatherRes] = await Promise.all([
    fetchWithTimeout(airUrl.toString(), 8000, undefined, fetchFn),
    fetchWithTimeout(weatherUrl.toString(), 8000, undefined, fetchFn).catch(() => null),
  ]);

  if (!airRes.ok) {
    throw new Error(`Upstream air-quality service error (HTTP ${airRes.status})`);
  }

  const airJson: unknown = await airRes.json();
  const airParsed = OpenMeteoAirResponseSchema.parse(airJson);

  let weatherParsed: OpenMeteoWeatherResponse | null = null;
  if (weatherRes && weatherRes.ok) {
    const wJson: unknown = await weatherRes.json();
    const wResult = OpenMeteoWeatherResponseSchema.safeParse(wJson);
    if (wResult.success) {
      weatherParsed = wResult.data;
    }
  }

  return { airParsed, weatherParsed };
}

/**
 * Optional OpenAQ v3 ground-station snapshot lookup when OPENAQ_API_KEY is configured.
 * Single latest sensor values are always tagged as instantaneous snapshots (never 24h averages).
 */
export async function tryFetchOpenAqStation(
  lat: number,
  lon: number,
  fetchFn: typeof fetch = fetch,
): Promise<OpenAqStationReading | null> {
  const apiKey = process.env.OPENAQ_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }

  try {
    const url = new URL('https://api.openaq.org/v3/locations');
    url.searchParams.set('coordinates', `${lat.toFixed(4)},${lon.toFixed(4)}`);
    url.searchParams.set('radius', '15000');
    url.searchParams.set('limit', '1');

    const res = await fetchWithTimeout(
      url.toString(),
      4500,
      { 'X-API-Key': apiKey },
      fetchFn,
    );
    if (!res.ok) return null;

    const parsedLocations = OpenAqLocationsSchema.safeParse(await res.json());
    if (!parsedLocations.success) return null;

    const loc = parsedLocations.data.results?.[0];
    if (!loc?.id) return null;

    const latestRes = await fetchWithTimeout(
      `https://api.openaq.org/v3/locations/${loc.id}/latest`,
      4500,
      { 'X-API-Key': apiKey },
      fetchFn,
    );
    if (!latestRes.ok) return null;

    const parsedLatest = OpenAqLatestSchema.safeParse(await latestRes.json());
    if (!parsedLatest.success) return null;

    const reading: OpenAqStationReading = {
      stationName: loc.name ?? `OpenAQ Station #${loc.id}`,
      distanceKm:
        typeof loc.distance === 'number'
          ? Math.round((loc.distance / 1000) * 10) / 10
          : null,
      lastUpdatedIso: loc.datetimeLast?.utc ?? null,
      isStale: false,
      pm25: null,
      pm10: null,
      no2: null,
      so2: null,
      o3: null,
      coMgM3: null,
    };

    for (const item of parsedLatest.data.results ?? []) {
      const name = item.parameter?.name?.toLowerCase();
      const val =
        typeof item.value === 'number' && Number.isFinite(item.value) ? item.value : null;
      if (val === null || val < 0) continue;
      if (name === 'pm25') reading.pm25 = roundToOne(val);
      if (name === 'pm10') reading.pm10 = roundToOne(val);
      if (name === 'no2') reading.no2 = roundToOne(val);
      if (name === 'so2') reading.so2 = roundToOne(val);
      if (name === 'o3') reading.o3 = roundToOne(val);
      if (name === 'co') {
        const unit = item.parameter?.units?.toLowerCase() ?? '';
        reading.coMgM3 =
          unit.includes('µg') || unit.includes('ug')
            ? convertCoUgToMg(val)
            : Math.round(val * 100) / 100;
      }
      if (!reading.lastUpdatedIso && item.datetime?.utc) {
        reading.lastUpdatedIso = item.datetime.utc;
      }
    }

    reading.isStale = isTimestampStale(reading.lastUpdatedIso);

    const hasAnyValue =
      reading.pm25 !== null ||
      reading.pm10 !== null ||
      reading.no2 !== null ||
      reading.so2 !== null ||
      reading.o3 !== null ||
      reading.coMgM3 !== null;

    return hasAnyValue ? reading : null;
  } catch {
    return null;
  }
}
