import type { LocationPoint } from '@vayu/shared';
import { z } from 'zod';
import { fetchWithTimeout, PROVIDER_TIMEOUTS_MS } from './httpClient';
import type {
  AirQualityProvider,
  GeocodingProvider,
  OpenMeteoAirResponse,
  OpenMeteoWeatherResponse,
} from './types';

/** Zod schema validating Open-Meteo CAMS air-quality responses. */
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

/** Zod schema validating Open-Meteo surface meteorology responses. */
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

/** Zod schema validating Open-Meteo geocoding search responses. */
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

function buildAirQualityUrl(lat: number, lon: number): string {
  const url = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  url.searchParams.set('latitude', String(lat));
  url.searchParams.set('longitude', String(lon));
  url.searchParams.set(
    'current',
    'pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone',
  );
  url.searchParams.set(
    'hourly',
    'pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone',
  );
  url.searchParams.set('past_days', '1');
  url.searchParams.set('forecast_days', '2');
  url.searchParams.set('timezone', 'auto');
  return url.toString();
}

function buildWeatherUrl(lat: number, lon: number): string {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(lat));
  url.searchParams.set('longitude', String(lon));
  url.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m',
  );
  url.searchParams.set('hourly', 'temperature_2m,relative_humidity_2m,wind_speed_10m');
  url.searchParams.set('past_days', '1');
  url.searchParams.set('forecast_days', '2');
  url.searchParams.set('timezone', 'auto');
  return url.toString();
}

/**
 * Creates an Open-Meteo provider implementing both {@link AirQualityProvider} and
 * {@link GeocodingProvider} with Zod payload validation and injectable `fetch`.
 *
 * @param fetchFn - Injectable `fetch` implementation.
 * @returns Provider instance.
 */
export function createOpenMeteoProvider(
  fetchFn: typeof fetch = fetch,
): AirQualityProvider & GeocodingProvider {
  return {
    async searchLocations(cleanQuery: string): Promise<LocationPoint[]> {
      const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
      url.searchParams.set('name', cleanQuery);
      url.searchParams.set('count', '8');
      url.searchParams.set('language', 'en');
      url.searchParams.set('format', 'json');

      const response = await fetchWithTimeout(
        url.toString(),
        PROVIDER_TIMEOUTS_MS.GEOCODING,
        undefined,
        fetchFn,
      );
      if (!response.ok) {
        throw new Error(`Geocoding provider returned HTTP ${response.status}`);
      }

      const parsed = OpenMeteoGeocodeSchema.parse(await response.json());
      return (parsed.results ?? []).map((item) => ({
        id: `om-${item.id}`,
        name: item.name,
        region: item.admin1 ?? '',
        country: item.country ?? '',
        lat: item.latitude,
        lon: item.longitude,
        timezone: item.timezone ?? 'auto',
      }));
    },

    async fetchAirAndWeather(
      lat: number,
      lon: number,
    ): Promise<{
      airParsed: OpenMeteoAirResponse;
      weatherParsed: OpenMeteoWeatherResponse | null;
    }> {
      const [airRes, weatherRes] = await Promise.all([
        fetchWithTimeout(
          buildAirQualityUrl(lat, lon),
          PROVIDER_TIMEOUTS_MS.AIR_AND_WEATHER,
          undefined,
          fetchFn,
        ),
        fetchWithTimeout(
          buildWeatherUrl(lat, lon),
          PROVIDER_TIMEOUTS_MS.AIR_AND_WEATHER,
          undefined,
          fetchFn,
        ).catch(() => null),
      ]);

      if (!airRes.ok) {
        throw new Error(`Upstream air-quality service error (HTTP ${airRes.status})`);
      }

      const airParsed = OpenMeteoAirResponseSchema.parse(await airRes.json());
      let weatherParsed: OpenMeteoWeatherResponse | null = null;
      if (weatherRes?.ok) {
        const result = OpenMeteoWeatherResponseSchema.safeParse(await weatherRes.json());
        if (result.success) {
          weatherParsed = result.data;
        }
      }

      return { airParsed, weatherParsed };
    },
  };
}
