import { z } from 'zod';
import { systemClock, type Clock } from '../utils/clock';
import {
  convertCoUgToMg,
  fetchWithTimeout,
  isTimestampStale,
  OPENAQ_SEARCH_RADIUS_METERS,
  PROVIDER_TIMEOUTS_MS,
  roundToOne,
} from './httpClient';
import type { OpenAqStationReading, StationProvider } from './types';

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

/** Configuration options for {@link createOpenAqProvider}. */
export interface OpenAqProviderOptions {
  readonly apiKey: string | null;
  readonly fetchFn?: typeof fetch;
  readonly clock?: Clock;
}

function parseLatestValues(
  items: NonNullable<z.infer<typeof OpenAqLatestSchema>['results']>,
  initialUpdatedIso: string | null,
): {
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  so2: number | null;
  o3: number | null;
  coMgM3: number | null;
  lastUpdatedIso: string | null;
} {
  let pm25: number | null = null;
  let pm10: number | null = null;
  let no2: number | null = null;
  let so2: number | null = null;
  let o3: number | null = null;
  let coMgM3: number | null = null;
  let lastUpdatedIso = initialUpdatedIso;

  for (const item of items) {
    const name = item.parameter?.name?.toLowerCase();
    const val =
      typeof item.value === 'number' && Number.isFinite(item.value) ? item.value : null;
    if (val === null || val < 0) continue;

    if (name === 'pm25') pm25 = roundToOne(val);
    else if (name === 'pm10') pm10 = roundToOne(val);
    else if (name === 'no2') no2 = roundToOne(val);
    else if (name === 'so2') so2 = roundToOne(val);
    else if (name === 'o3') o3 = roundToOne(val);
    else if (name === 'co') {
      const unit = item.parameter?.units?.toLowerCase() ?? '';
      coMgM3 =
        unit.includes('µg') || unit.includes('ug')
          ? convertCoUgToMg(val)
          : Math.round(val * 100) / 100;
    }

    if (!lastUpdatedIso && item.datetime?.utc) {
      lastUpdatedIso = item.datetime.utc;
    }
  }

  return { pm25, pm10, no2, so2, o3, coMgM3, lastUpdatedIso };
}

/**
 * Creates an optional OpenAQ v3 ground-station snapshot provider.
 * Single latest values are always treated as instantaneous snapshots and checked against
 * a strict 6-hour staleness threshold using the injected {@link Clock}.
 *
 * @param options - Optional OpenAQ API key, fetch implementation, and clock.
 * @returns {@link StationProvider} instance.
 */
export function createOpenAqProvider(options: OpenAqProviderOptions): StationProvider {
  const apiKey = options.apiKey;
  const fetchFn = options.fetchFn ?? fetch;
  const clock = options.clock ?? systemClock;

  return {
    isConfigured: apiKey !== null,

    async tryFetchStation(
      lat: number,
      lon: number,
    ): Promise<OpenAqStationReading | null> {
      if (apiKey === null) return null;

      try {
        const url = new URL('https://api.openaq.org/v3/locations');
        url.searchParams.set('coordinates', `${lat.toFixed(4)},${lon.toFixed(4)}`);
        url.searchParams.set('radius', OPENAQ_SEARCH_RADIUS_METERS);
        url.searchParams.set('limit', '1');

        const headers = { 'X-API-Key': apiKey };
        const res = await fetchWithTimeout(
          url.toString(),
          PROVIDER_TIMEOUTS_MS.OPENAQ,
          headers,
          fetchFn,
        );
        if (!res.ok) return null;

        const parsedLocations = OpenAqLocationsSchema.safeParse(await res.json());
        const loc = parsedLocations.success
          ? parsedLocations.data.results?.[0]
          : undefined;
        if (!loc?.id) return null;

        const latestRes = await fetchWithTimeout(
          `https://api.openaq.org/v3/locations/${loc.id}/latest`,
          PROVIDER_TIMEOUTS_MS.OPENAQ,
          headers,
          fetchFn,
        );
        if (!latestRes.ok) return null;

        const parsedLatest = OpenAqLatestSchema.safeParse(await latestRes.json());
        if (!parsedLatest.success) return null;

        const values = parseLatestValues(
          parsedLatest.data.results ?? [],
          loc.datetimeLast?.utc ?? null,
        );

        const hasAnyValue =
          values.pm25 !== null ||
          values.pm10 !== null ||
          values.no2 !== null ||
          values.so2 !== null ||
          values.o3 !== null ||
          values.coMgM3 !== null;
        if (!hasAnyValue) return null;

        return {
          stationName: loc.name ?? `OpenAQ Station #${loc.id}`,
          distanceKm:
            typeof loc.distance === 'number'
              ? Math.round((loc.distance / 1000) * 10) / 10
              : null,
          lastUpdatedIso: values.lastUpdatedIso,
          isStale: isTimestampStale(values.lastUpdatedIso, undefined, clock),
          pm25: values.pm25,
          pm10: values.pm10,
          no2: values.no2,
          so2: values.so2,
          o3: values.o3,
          coMgM3: values.coMgM3,
        };
      } catch {
        return null;
      }
    },
  };
}
