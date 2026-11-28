import {
  PrefixTrie,
  PRESET_LOCATIONS,
  type AirQualitySnapshot,
  type LocationPoint,
} from '@vayu/shared';
import {
  buildSha256CacheKey,
  DEFAULT_MAX_CACHE_ENTRIES,
  InFlightCoalescer,
  LruTtlCache,
  type CacheStats,
} from '../data-structures';
import type {
  AirQualityProvider,
  GeocodingProvider,
  StationProvider,
} from '../providers/types';
import { systemClock, type Clock } from '../utils/clock';
import { assembleAirQualitySnapshot } from './snapshotBuilder';

const AIR_QUALITY_CACHE_TTL_MS = 10 * 60 * 1000;
const GEOCODE_CACHE_TTL_MS = 60 * 60 * 1000;

/** Service contract for air-quality snapshot retrieval and city geocoding. */
export interface AirQualityService {
  searchLocations(query: string): Promise<LocationPoint[]>;
  getAirQualityForLocation(
    location: LocationPoint,
    options?: { readonly bypassCache?: boolean },
  ): Promise<AirQualitySnapshot>;
  getCacheStats(): CacheStats;
  clearCache(): void;
}

/** Injectable dependencies for {@link createAirQualityService}. */
export interface AirQualityServiceDeps {
  readonly airQualityProvider: AirQualityProvider;
  readonly geocodingProvider: GeocodingProvider;
  readonly stationProvider: StationProvider;
  readonly clock?: Clock;
  readonly airQualityCache?: LruTtlCache<string, AirQualitySnapshot>;
  readonly geocodeCache?: LruTtlCache<string, LocationPoint[]>;
}

function buildPresetLocationTrie(): PrefixTrie<LocationPoint> {
  const trie = new PrefixTrie<LocationPoint>();
  for (const location of PRESET_LOCATIONS) {
    trie.insert([location.name, location.region, location.country], location);
  }
  return trie;
}

/**
 * Factory creating a fully isolated {@link AirQualityService} with bounded O(1) LRU+TTL
 * caching, O(1) concurrent request coalescing (`InFlightCoalescer`), and O(m) PrefixTrie
 * fallback lookup across preset Indian cities.
 *
 * @param deps - Injected providers, clock, and optional custom cache instances.
 * @returns Configured {@link AirQualityService}.
 */
export function createAirQualityService(deps: AirQualityServiceDeps): AirQualityService {
  const clock = deps.clock ?? systemClock;
  const airQualityCache =
    deps.airQualityCache ??
    new LruTtlCache<string, AirQualitySnapshot>({
      maxEntries: DEFAULT_MAX_CACHE_ENTRIES,
      defaultTtlMs: AIR_QUALITY_CACHE_TTL_MS,
      clock,
    });
  const geocodeCache =
    deps.geocodeCache ??
    new LruTtlCache<string, LocationPoint[]>({
      maxEntries: DEFAULT_MAX_CACHE_ENTRIES,
      defaultTtlMs: GEOCODE_CACHE_TTL_MS,
      clock,
    });

  const airQualityCoalescer = new InFlightCoalescer<string, AirQualitySnapshot>();
  const geocodeCoalescer = new InFlightCoalescer<string, LocationPoint[]>();
  const presetTrie = buildPresetLocationTrie();

  return {
    async searchLocations(query: string): Promise<LocationPoint[]> {
      const clean = query.trim();
      if (clean.length < 2) {
        return [...PRESET_LOCATIONS];
      }

      const cacheKey = buildSha256CacheKey('geocode', { query: clean.toLowerCase() });
      const cached = geocodeCache.get(cacheKey);
      if (cached !== undefined) {
        return cached;
      }

      try {
        const results = await geocodeCoalescer.run(cacheKey, () =>
          deps.geocodingProvider.searchLocations(clean),
        );
        geocodeCache.set(cacheKey, results);
        return results;
      } catch {
        const prefixMatches = presetTrie.searchPrefix(clean);
        if (prefixMatches.length > 0) {
          return prefixMatches;
        }
        const lower = clean.toLowerCase();
        return PRESET_LOCATIONS.filter(
          (loc) =>
            loc.name.toLowerCase().includes(lower) ||
            loc.region.toLowerCase().includes(lower) ||
            loc.country.toLowerCase().includes(lower),
        );
      }
    },

    async getAirQualityForLocation(
      location: LocationPoint,
      options: { readonly bypassCache?: boolean } = {},
    ): Promise<AirQualitySnapshot> {
      const cacheKey = buildSha256CacheKey('air-quality', {
        lat: location.lat.toFixed(3),
        lon: location.lon.toFixed(3),
        openAqEnabled: deps.stationProvider.isConfigured,
      });

      if (!options.bypassCache) {
        const cached = airQualityCache.get(cacheKey);
        if (cached !== undefined) {
          return { ...cached, cacheStatus: 'hit' };
        }
      }

      const fetchAndAssemble = async (): Promise<AirQualitySnapshot> => {
        const [{ airParsed, weatherParsed }, openAqStation] = await Promise.all([
          deps.airQualityProvider.fetchAirAndWeather(location.lat, location.lon),
          deps.stationProvider.tryFetchStation(location.lat, location.lon),
        ]);

        const snapshot = assembleAirQualitySnapshot({
          location,
          airParsed,
          weatherParsed,
          openAqStation,
          clock,
        });
        airQualityCache.set(cacheKey, snapshot);
        return snapshot;
      };

      if (options.bypassCache) {
        return fetchAndAssemble();
      }
      return airQualityCoalescer.run(cacheKey, fetchAndAssemble);
    },

    getCacheStats(): CacheStats {
      return airQualityCache.getStats();
    },

    clearCache(): void {
      airQualityCache.clear();
      geocodeCache.clear();
    },
  };
}
