import type { AirQualitySnapshot, LocationPoint } from '../../src/types/vayu';
import {
  buildSha256CacheKey,
  DEFAULT_MAX_CACHE_ENTRIES,
  LruTtlCache,
} from '../cache/lruTtlCache';
import {
  fetchOpenMeteoAirAndWeather,
  fetchOpenMeteoGeocoding,
  isTimestampStale,
  PRESET_LOCATIONS,
  tryFetchOpenAqStation,
} from './airQuality/providers';
import { assembleAirQualitySnapshot } from './airQuality/snapshotBuilder';

export { assembleAirQualitySnapshot, isTimestampStale, PRESET_LOCATIONS };

const airQualityCache = new LruTtlCache<AirQualitySnapshot>({
  maxEntries: DEFAULT_MAX_CACHE_ENTRIES,
  defaultTtlMs: 10 * 60 * 1000, // 10 minutes
});

const geocodeCache = new LruTtlCache<LocationPoint[]>({
  maxEntries: DEFAULT_MAX_CACHE_ENTRIES,
  defaultTtlMs: 60 * 60 * 1000, // 60 minutes
});

export async function searchLocations(
  query: string,
  fetchFn: typeof fetch = fetch,
): Promise<LocationPoint[]> {
  const clean = query.trim();
  if (clean.length < 2) {
    return PRESET_LOCATIONS;
  }

  const cacheKey = buildSha256CacheKey('geocode', { query: clean.toLowerCase() });
  const cached = geocodeCache.get(cacheKey);
  if (cached) return cached;

  try {
    const results = await fetchOpenMeteoGeocoding(clean, fetchFn);
    geocodeCache.set(cacheKey, results);
    return results;
  } catch {
    const lower = clean.toLowerCase();
    return PRESET_LOCATIONS.filter(
      (loc) =>
        loc.name.toLowerCase().includes(lower) ||
        loc.region.toLowerCase().includes(lower) ||
        loc.country.toLowerCase().includes(lower),
    );
  }
}

export async function getAirQualityForLocation(
  location: LocationPoint,
  options: { bypassCache?: boolean; fetchFn?: typeof fetch } = {},
): Promise<AirQualitySnapshot> {
  const cacheKey = buildSha256CacheKey('air-quality', {
    lat: location.lat.toFixed(3),
    lon: location.lon.toFixed(3),
    openAqEnabled: Boolean(process.env.OPENAQ_API_KEY?.trim()),
  });

  if (!options.bypassCache) {
    const cached = airQualityCache.get(cacheKey);
    if (cached) {
      return { ...cached, cacheStatus: 'hit' };
    }
  }

  const fetchFn = options.fetchFn ?? fetch;
  const [{ airParsed, weatherParsed }, openAqStation] = await Promise.all([
    fetchOpenMeteoAirAndWeather(location.lat, location.lon, fetchFn),
    tryFetchOpenAqStation(location.lat, location.lon, fetchFn),
  ]);

  const snapshot = assembleAirQualitySnapshot({
    location,
    airParsed,
    weatherParsed,
    openAqStation,
  });

  airQualityCache.set(cacheKey, snapshot);
  return snapshot;
}

export function getAirQualityCacheStats() {
  return airQualityCache.getStats();
}

export function clearAirQualityCache(): void {
  airQualityCache.clear();
  geocodeCache.clear();
}
