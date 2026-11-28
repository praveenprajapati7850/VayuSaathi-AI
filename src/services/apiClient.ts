import { z } from 'zod';
import {
  AirQualitySnapshotSchema,
  LocationPointSchema,
  RoutineGenerationResponseSchema,
  type AirQualitySnapshot,
  type HouseholdProfile,
  type LocationPoint,
  type RoutineGenerationResponse,
} from '../types/vayu';

export const DEFAULT_LOCATION: LocationPoint = {
  id: 'delhi-in',
  name: 'New Delhi',
  region: 'Delhi NCR',
  country: 'India',
  lat: 28.6139,
  lon: 77.209,
  timezone: 'Asia/Kolkata',
};

export const FALLBACK_PRESET_LOCATIONS: LocationPoint[] = [
  DEFAULT_LOCATION,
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

export const HealthResponseSchema = z.object({
  status: z.string(),
  service: z.string(),
  timestampIso: z.string(),
  geminiConfigured: z.boolean(),
  openAqConfigured: z.boolean(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const LocationSearchResponseSchema = z.object({
  results: z.array(LocationPointSchema),
  presets: z.array(LocationPointSchema),
});
export type LocationSearchResponse = z.infer<typeof LocationSearchResponseSchema>;

const ErrorBodySchema = z.object({
  error: z.string().optional(),
});

/**
 * Prevents raw upstream JSON/HTML dumps or overly long provider strings from reaching end users.
 */
export function sanitizeClientErrorMessage(
  candidate: string | undefined,
  fallback: string,
): string {
  if (!candidate) return fallback;
  const trimmed = candidate.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > 220 ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('<') ||
    /stack|exception|econnrefused|enotfound|unexpected token/i.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}

export async function fetchHealth(
  signal?: AbortSignal,
  fetchFn: typeof fetch = fetch,
): Promise<HealthResponse> {
  const res = await fetchFn('/api/health', { signal });
  if (!res.ok) {
    throw new Error('Health check service is temporarily unavailable.');
  }
  const raw: unknown = await res.json();
  const parsed = HealthResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Received unexpected health response format.');
  }
  return parsed.data;
}

export async function searchLocationsApi(
  query: string,
  signal?: AbortSignal,
  fetchFn: typeof fetch = fetch,
): Promise<LocationSearchResponse> {
  const url = `/api/locations/search?q=${encodeURIComponent(query)}`;
  const res = await fetchFn(url, { signal });
  const raw: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errBody = ErrorBodySchema.safeParse(raw);
    throw new Error(
      sanitizeClientErrorMessage(
        errBody.success ? errBody.data.error : undefined,
        'Location search is temporarily unavailable. Please choose a preset city.',
      ),
    );
  }
  const parsed = LocationSearchResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Received unexpected location search response format.');
  }
  return parsed.data;
}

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

  const res = await fetchFn(`/api/air-quality?${params.toString()}`, { signal });
  const raw: unknown = await res.json().catch(() => ({}));

  if (!res.ok) {
    const errBody = ErrorBodySchema.safeParse(raw);
    throw new Error(
      sanitizeClientErrorMessage(
        errBody.success ? errBody.data.error : undefined,
        'Unable to load air-quality forecast right now. Please try again shortly.',
      ),
    );
  }

  const parsed = AirQualitySnapshotSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      'Air-quality response failed runtime schema validation. Please retry.',
    );
  }
  return parsed.data;
}

export async function generateRoutineApi(
  location: LocationPoint,
  profile: HouseholdProfile,
  signal?: AbortSignal,
  fetchFn: typeof fetch = fetch,
): Promise<RoutineGenerationResponse> {
  const res = await fetchFn('/api/routine/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ location, profile }),
    signal,
  });
  const raw: unknown = await res.json().catch(() => ({}));

  if (!res.ok) {
    const errBody = ErrorBodySchema.safeParse(raw);
    throw new Error(
      sanitizeClientErrorMessage(
        errBody.success ? errBody.data.error : undefined,
        'Unable to generate a personalized routine right now. Please try again.',
      ),
    );
  }

  const parsed = RoutineGenerationResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      'Routine response failed runtime schema validation. Please retry.',
    );
  }
  return parsed.data;
}
