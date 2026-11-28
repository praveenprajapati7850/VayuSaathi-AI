import { PRESET_LOCATIONS } from '@vayu/shared';
import { describe, expect, it, vi } from 'vitest';
import { createCustomPledge, togglePledgeById } from '../../src/context/pledgeHelpers';
import {
  DEFAULT_LOCATION,
  fetchAirQualityApi,
  generateRoutineApi,
  searchLocationsApi,
} from '../../src/services/apiClient';
import {
  DEFAULT_HOUSEHOLD_PROFILE,
  DEFAULT_PLEDGES,
  loadSavedLocation,
  loadSavedPledges,
  loadSavedProfile,
  saveLocation,
  savePledges,
  saveProfile,
} from '../../src/services/storage';
import { buildAirQualitySnapshot, buildRoutineResponse } from '../../src/test/builders';
import {
  formatObservationBasisLabel,
  formatReadableTimestamp,
  formatSourceShortLabel,
  getCpcbStyle,
  isSnapshotStale,
} from '../../src/utils/aqiStyles';
import {
  getTransportModeOptions,
  parseCookingFuel,
  parseOutdoorWindow,
  parsePledgeCategory,
  parseSupportedLanguage,
  parseTransportModeId,
  parseVentilationHabit,
} from '../../src/utils/formParsers';

function createMemoryStorage(shouldThrow = false): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => map.delete(k),
    getItem: (k: string) => {
      if (shouldThrow) throw new Error('Storage denied');
      return map.get(k) ?? null;
    },
    setItem: (k: string, v: string) => {
      if (shouldThrow) throw new DOMException('QuotaExceededError');
      map.set(k, v);
    },
  };
}

describe('apiClient (Typed Zod Validation, Abort, Error Extraction)', () => {
  it('fetches and validates air quality, locations, and routine payloads', async () => {
    const snapshot = buildAirQualitySnapshot();
    const routine = buildRoutineResponse();
    const card0 = routine.plan.whyThisWhyNowCards[0];
    const slot0 = routine.plan.scheduleSlots[0];
    if (card0) {
      routine.plan.whyThisWhyNowCards.push({
        ...card0,
        id: 'card-2',
        priority: 'Medium',
      });
    }
    if (slot0) {
      routine.plan.scheduleSlots.push(
        { ...slot0, timeWindow: '17:00 – 19:00', indoorOutdoor: 'Transit' },
        { ...slot0, timeWindow: '20:00 – 22:00', indoorOutdoor: 'Indoor' },
      );
    }

    const okFetch: typeof fetch = vi.fn(async (input) => {
      const url = String(input);
      if (url.includes('/api/air-quality')) {
        return new Response(JSON.stringify(snapshot), { status: 200 });
      }
      if (url.includes('/api/locations/search')) {
        return new Response(
          JSON.stringify({ results: [DEFAULT_LOCATION], presets: [...PRESET_LOCATIONS] }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify(routine), { status: 200 });
    });

    const aqi = await fetchAirQualityApi(DEFAULT_LOCATION, true, undefined, okFetch);
    expect(aqi.cpcb.aqi).toBe(315);

    const search = await searchLocationsApi('Delhi', undefined, okFetch);
    expect(search.results[0]?.name).toBe('New Delhi');

    const gen = await generateRoutineApi(
      DEFAULT_LOCATION,
      { ...DEFAULT_HOUSEHOLD_PROFILE },
      undefined,
      okFetch,
    );
    expect(gen.generationMode).toBe('deterministic-fallback');

    // Pre-aborted AbortSignal propagates immediately
    const aborted = new AbortController();
    aborted.abort();
    const abortFetch: typeof fetch = vi.fn(async (_url, init) => {
      if (init?.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      return new Response('{}');
    });
    await expect(
      fetchAirQualityApi(DEFAULT_LOCATION, false, aborted.signal, abortFetch),
    ).rejects.toThrow();

    // Live abort listener
    const liveAbort = new AbortController();
    const pendingFetch: typeof fetch = vi.fn(
      (_url, init) =>
        new Promise<Response>((_res, rej) => {
          init?.signal?.addEventListener('abort', () => rej(new Error('aborted')));
        }),
    );
    const pending = searchLocationsApi('Del', liveAbort.signal, pendingFetch);
    liveAbort.abort();
    await expect(pending).rejects.toThrow('aborted');
  });

  it('surfaces server error messages, status fallback, and invalid contract errors', async () => {
    const errJsonFetch: typeof fetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ error: 'Upstream unavailable' }), { status: 502 }),
    );
    await expect(
      fetchAirQualityApi(DEFAULT_LOCATION, false, undefined, errJsonFetch),
    ).rejects.toThrow('Upstream unavailable');

    const nonJsonErrFetch: typeof fetch = vi.fn(
      async () => new Response('bad', { status: 503 }),
    );
    await expect(searchLocationsApi('x', undefined, nonJsonErrFetch)).rejects.toThrow(
      'Request failed with status 503.',
    );

    const badSchemaFetch: typeof fetch = vi.fn(
      async () => new Response(JSON.stringify({ wrong: true }), { status: 200 }),
    );
    await expect(
      fetchAirQualityApi(DEFAULT_LOCATION, false, undefined, badSchemaFetch),
    ).rejects.toThrow(/unexpected air-quality payload format/);
    await expect(searchLocationsApi('x', undefined, badSchemaFetch)).rejects.toThrow(
      /unexpected location search response format/,
    );
    await expect(
      generateRoutineApi(
        DEFAULT_LOCATION,
        { ...DEFAULT_HOUSEHOLD_PROFILE },
        undefined,
        badSchemaFetch,
      ),
    ).rejects.toThrow(/unexpected personalized routine format/);
  });
});

describe('storage (Versioned Zod Envelopes + Quota/Corruption Fallback)', () => {
  it('saves and loads validated envelopes and recovers safely from corrupt or quota-failing storage', () => {
    const storage = createMemoryStorage();
    expect(loadSavedProfile(storage).commuteMode).toBe(
      DEFAULT_HOUSEHOLD_PROFILE.commuteMode,
    );
    expect(loadSavedLocation(storage).id).toBe(DEFAULT_LOCATION.id);
    expect(loadSavedPledges(storage).length).toBe(DEFAULT_PLEDGES.length);

    const customProfile = { ...DEFAULT_HOUSEHOLD_PROFILE, commuteDistanceKm: 25 };
    expect(saveProfile(customProfile, storage)).toBe(true);
    expect(loadSavedProfile(storage).commuteDistanceKm).toBe(25);

    const mumbai = PRESET_LOCATIONS[1] ?? DEFAULT_LOCATION;
    expect(saveLocation(mumbai, storage)).toBe(true);
    expect(loadSavedLocation(storage).name).toBe(mumbai.name);

    const firstPledgeId = DEFAULT_PLEDGES[0]?.id ?? 'pledge-1';
    const toggled = togglePledgeById(DEFAULT_PLEDGES, firstPledgeId);
    const added = [
      ...toggled,
      createCustomPledge('Check HEPA filter weekly', 'Indoor Air'),
    ];
    expect(savePledges(added, storage)).toBe(true);
    expect(loadSavedPledges(storage).length).toBe(DEFAULT_PLEDGES.length + 1);

    // Corrupt JSON & wrong schema version fall back cleanly
    storage.setItem('vayusaathi_profile_v1', '{broken-json');
    expect(loadSavedProfile(storage)).toEqual(DEFAULT_HOUSEHOLD_PROFILE);
    storage.setItem('vayusaathi_location_v1', JSON.stringify({ version: 999, data: {} }));
    expect(loadSavedLocation(storage)).toEqual(DEFAULT_LOCATION);

    // QuotaExceededError / denied storage never throws
    const throwingStorage = createMemoryStorage(true);
    expect(saveProfile(customProfile, throwingStorage)).toBe(false);
    expect(loadSavedProfile(throwingStorage)).toEqual(DEFAULT_HOUSEHOLD_PROFILE);
  });
});

describe('aqiStyles & formParsers', () => {
  it('formats all CPCB styles, sources, observation bases, timestamps, and form enums', () => {
    expect(getCpcbStyle('Good').symbol).toBe('●');
    expect(getCpcbStyle('Severe').rangeLabel).toBe('401–500');
    expect(getCpcbStyle('Insufficient Data').rangeLabel).toBe('N/A');

    expect(formatSourceShortLabel('openaq-station')).toContain('OpenAQ');
    expect(formatSourceShortLabel('openmeteo-model')).toContain('Open-Meteo');
    expect(formatSourceShortLabel('blended-station-model')).toContain('OpenAQ');

    expect(formatObservationBasisLabel('24h-verified-average', '24h')).toContain('24h');
    expect(formatObservationBasisLabel('8h-verified-average', '8h')).toContain('8h');
    expect(formatObservationBasisLabel('1h-verified-average', '1h')).toContain('1h');
    expect(formatObservationBasisLabel('rolling-model-average', '24h')).toContain('24h');
    expect(formatObservationBasisLabel('hourly-model-point', '1h')).toContain(
      'unaveraged',
    );
    expect(formatObservationBasisLabel('instantaneous-snapshot', '24h')).toContain(
      'not 24h avg',
    );

    expect(isSnapshotStale(undefined)).toBe(true);
    expect(isSnapshotStale('not-a-date')).toBe(true);
    expect(
      isSnapshotStale(
        '2026-11-28T11:55:00Z',
        20 * 60_000,
        Date.parse('2026-11-28T12:00:00Z'),
      ),
    ).toBe(false);
    expect(
      isSnapshotStale(
        '2026-11-28T10:00:00Z',
        20 * 60_000,
        Date.parse('2026-11-28T12:00:00Z'),
      ),
    ).toBe(true);

    expect(formatReadableTimestamp(undefined)).toBe('Timestamp unavailable');
    expect(formatReadableTimestamp('invalid')).toBe('invalid');
    expect(formatReadableTimestamp('2026-11-28T12:00:00Z')).toContain('28');

    expect(getTransportModeOptions().length).toBeGreaterThanOrEqual(8);
    expect(parseTransportModeId('metro-rail', 'city-bus')).toBe('metro-rail');
    expect(parseTransportModeId('unknown', 'city-bus')).toBe('city-bus');
    expect(parseCookingFuel('induction', 'lpg')).toBe('induction');
    expect(parseCookingFuel('unknown', 'lpg')).toBe('lpg');
    expect(parseVentilationHabit('cross-ventilation', 'closed-ac')).toBe(
      'cross-ventilation',
    );
    expect(parseVentilationHabit('unknown', 'closed-ac')).toBe('closed-ac');
    expect(parseSupportedLanguage('hi', 'en')).toBe('hi');
    expect(parseSupportedLanguage('xx', 'en')).toBe('en');
    expect(parseOutdoorWindow('midday', 'early-morning')).toBe('midday');
    expect(parseOutdoorWindow('xx', 'early-morning')).toBe('early-morning');
    expect(parsePledgeCategory('Community', 'Commute')).toBe('Community');
    expect(parsePledgeCategory('xx', 'Commute')).toBe('Commute');
  });
});
