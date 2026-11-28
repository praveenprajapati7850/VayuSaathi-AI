import {
  AirQualitySnapshotSchema,
  DEFAULT_LOCATION,
  LocationSearchResponseSchema,
  RoutineGenerationResponseSchema,
  type AirQualitySnapshot,
  type HouseholdProfile,
  type LocationPoint,
  type RoutineGenerationResponse,
} from '@vayu/shared';

export { DEFAULT_LOCATION };

const API_TIMEOUT_MS = 28_000;

async function fetchJson(
  url: string,
  init?: RequestInit,
  externalSignal?: AbortSignal,
  fetchFn: typeof fetch = fetch,
): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  const onExternalAbort = (): void => {
    controller.abort();
  };
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  try {
    const response = await fetchFn(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...init?.headers,
      },
    });

    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const serverMessage =
        typeof data === 'object' &&
        data !== null &&
        'error' in data &&
        typeof (data as { error: unknown }).error === 'string'
          ? (data as { error: string }).error
          : `Request failed with status ${response.status}.`;
      throw new Error(serverMessage);
    }
    return data;
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

/**
 * Fetches live or cached air-quality snapshot from `GET /api/air-quality` and validates
 * the response contract against {@link AirQualitySnapshotSchema}.
 *
 * @param location - Selected city coordinates and metadata.
 * @param bypassCache - When true, appends `refresh=1` to bypass server LRU cache.
 * @param signal - Optional `AbortSignal` cancelling superseded requests.
 * @param fetchFn - Injectable `fetch` for deterministic unit testing.
 * @returns Validated {@link AirQualitySnapshot}.
 */
export async function fetchAirQualityApi(
  location: LocationPoint,
  bypassCache = false,
  signal?: AbortSignal,
  fetchFn: typeof fetch = fetch,
): Promise<AirQualitySnapshot> {
  const params = new URLSearchParams({
    lat: String(location.lat),
    lon: String(location.lon),
    name: location.name,
    region: location.region,
    country: location.country,
  });
  if (bypassCache) {
    params.set('refresh', '1');
  }

  const raw = await fetchJson(
    `/api/air-quality?${params.toString()}`,
    undefined,
    signal,
    fetchFn,
  );
  const parsed = AirQualitySnapshotSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      'Received an unexpected air-quality payload format from the server. Please retry.',
    );
  }
  return parsed.data;
}

/**
 * Queries `GET /api/locations/search` and validates results against {@link LocationSearchResponseSchema}.
 *
 * @param query - City search query string.
 * @param signal - Optional `AbortSignal` cancelling superseded debounced queries.
 * @param fetchFn - Injectable `fetch` for testing.
 * @returns Validated matching cities and Indian metropolitan presets.
 */
export async function searchLocationsApi(
  query: string,
  signal?: AbortSignal,
  fetchFn: typeof fetch = fetch,
): Promise<{ results: LocationPoint[]; presets: LocationPoint[] }> {
  const params = new URLSearchParams({ q: query });
  const raw = await fetchJson(
    `/api/locations/search?${params.toString()}`,
    undefined,
    signal,
    fetchFn,
  );
  const parsed = LocationSearchResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Received an unexpected location search response format.');
  }
  return parsed.data;
}

/**
 * Submits household profile and location to `POST /api/routine/generate` and validates
 * the response against {@link RoutineGenerationResponseSchema}.
 *
 * @param location - Active location.
 * @param profile - Validated household profile.
 * @param signal - Optional `AbortSignal`.
 * @param fetchFn - Injectable `fetch` for testing.
 * @returns Validated {@link RoutineGenerationResponse}.
 */
export async function generateRoutineApi(
  location: LocationPoint,
  profile: HouseholdProfile,
  signal?: AbortSignal,
  fetchFn: typeof fetch = fetch,
): Promise<RoutineGenerationResponse> {
  const raw = await fetchJson(
    '/api/routine/generate',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ location, profile }),
    },
    signal,
    fetchFn,
  );
  const parsed = RoutineGenerationResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      'Received an unexpected personalized routine format from the server. Please retry.',
    );
  }
  return parsed.data;
}
