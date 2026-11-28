import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_LOCATION } from '../services/apiClient';
import {
  DEFAULT_PROFILE,
  INITIAL_PLEDGES,
  loadSavedLocation,
  loadSavedPledges,
  loadSavedProfile,
  saveLocation,
  savePledges,
  saveProfile,
  STORAGE_KEYS,
  STORAGE_SCHEMA_VERSION,
} from '../services/storage';
import type { HouseholdPledge, HouseholdProfile, LocationPoint } from '../types/vayu';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Browser Storage Validation, Migration & Resilience', () => {
  it('round-trips valid locations, profiles, and pledges with versioned envelopes', () => {
    const mumbai: LocationPoint = {
      id: 'mumbai-in',
      name: 'Mumbai',
      region: 'Maharashtra',
      country: 'India',
      lat: 19.076,
      lon: 72.8777,
      timezone: 'Asia/Kolkata',
    };
    expect(saveLocation(mumbai)).toBe(true);
    expect(loadSavedLocation()).toEqual(mumbai);

    const rawLoc = JSON.parse(
      window.localStorage.getItem(STORAGE_KEYS.location) ?? '{}',
    ) as { version?: number; data?: LocationPoint };
    expect(rawLoc.version).toBe(STORAGE_SCHEMA_VERSION);
    expect(rawLoc.data?.name).toBe('Mumbai');

    const customProfile: HouseholdProfile = {
      sensitivityGroups: ['seniors', 'asthma-respiratory'],
      commuteMode: 'metro-rail',
      commuteDistanceKm: 18.5,
      preferredOutdoorWindow: 'midday',
      cookingFuel: 'induction',
      hasPurifier: true,
      language: 'hi',
      customContext: 'Morning walk with senior parent',
    };
    expect(saveProfile(customProfile)).toBe(true);
    expect(loadSavedProfile()).toEqual(customProfile);

    const customPledges: HouseholdPledge[] = [
      {
        id: 'p1',
        title: 'Take Metro rail four days a week instead of solo car',
        category: 'Commute',
        estimatedCo2Impact: '12 kg CO2/week',
        completed: true,
        updatedAtIso: '2026-11-27T08:00:00.000Z',
      },
    ];
    expect(savePledges(customPledges)).toBe(true);
    expect(loadSavedPledges()).toEqual(customPledges);
  });

  it('falls back safely on empty storage or syntactically invalid JSON', () => {
    expect(loadSavedLocation()).toEqual(DEFAULT_LOCATION);
    expect(loadSavedProfile()).toEqual(DEFAULT_PROFILE);
    expect(loadSavedPledges()).toEqual(INITIAL_PLEDGES);

    window.localStorage.setItem(STORAGE_KEYS.location, '{broken');
    window.localStorage.setItem(STORAGE_KEYS.profile, 'not-json');
    window.localStorage.setItem(STORAGE_KEYS.pledges, '[{"unterminated');

    expect(loadSavedLocation()).toEqual(DEFAULT_LOCATION);
    expect(loadSavedProfile()).toEqual(DEFAULT_PROFILE);
    expect(loadSavedPledges()).toEqual(INITIAL_PLEDGES);
  });

  it('rejects out-of-range coordinates, NaN values, and missing names in saved locations', () => {
    const invalidLocations = [
      { id: 'bad1', name: 'Bad Lat', region: '', country: '', lat: 95, lon: 77 },
      { id: 'bad2', name: 'Bad Lon', region: '', country: '', lat: 28, lon: -195 },
      { id: 'bad3', name: '', region: '', country: '', lat: 28, lon: 77 },
      { id: 'bad4', name: 'String Lat', region: '', country: '', lat: '28', lon: 77 },
    ];

    for (const bad of invalidLocations) {
      window.localStorage.setItem(STORAGE_KEYS.location, JSON.stringify(bad));
      expect(loadSavedLocation()).toEqual(DEFAULT_LOCATION);
    }

    expect(
      saveLocation({
        ...DEFAULT_LOCATION,
        lat: Number.NaN,
      }),
    ).toBe(false);
  });

  it('rejects corrupted household profiles, invalid sensitivity groups, and unexpected fields', () => {
    // Invalid sensitivity group enum
    window.localStorage.setItem(
      STORAGE_KEYS.profile,
      JSON.stringify({
        ...DEFAULT_PROFILE,
        sensitivityGroups: ['invalid-group'],
      }),
    );
    expect(loadSavedProfile()).toEqual(DEFAULT_PROFILE);

    // Empty sensitivity groups array
    window.localStorage.setItem(
      STORAGE_KEYS.profile,
      JSON.stringify({
        ...DEFAULT_PROFILE,
        sensitivityGroups: [],
      }),
    );
    expect(loadSavedProfile()).toEqual(DEFAULT_PROFILE);

    // Invalid commute distance and unexpected injected property
    window.localStorage.setItem(
      STORAGE_KEYS.profile,
      JSON.stringify({
        ...DEFAULT_PROFILE,
        commuteDistanceKm: -4,
      }),
    );
    expect(loadSavedProfile()).toEqual(DEFAULT_PROFILE);

    window.localStorage.setItem(
      STORAGE_KEYS.profile,
      JSON.stringify({
        ...DEFAULT_PROFILE,
        unexpectedFlag: true,
      }),
    );
    expect(loadSavedProfile()).toEqual(DEFAULT_PROFILE);

    // Non-object payload (array or primitive)
    window.localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(['array']));
    expect(loadSavedProfile()).toEqual(DEFAULT_PROFILE);
  });

  it('migrates legacy unversioned v1 payloads and fills missing optional fields', () => {
    // Legacy v1 location without optional region/country/timezone
    window.localStorage.setItem(
      STORAGE_KEYS.location,
      JSON.stringify({
        id: 'jaipur-in',
        name: 'Jaipur',
        lat: 26.9124,
        lon: 75.7873,
      }),
    );
    expect(loadSavedLocation()).toEqual({
      id: 'jaipur-in',
      name: 'Jaipur',
      region: '',
      country: '',
      lat: 26.9124,
      lon: 75.7873,
    });

    // Legacy v1 profile omitting customContext
    window.localStorage.setItem(
      STORAGE_KEYS.profile,
      JSON.stringify({
        sensitivityGroups: ['children'],
        commuteMode: 'cycling',
        commuteDistanceKm: 6,
        preferredOutdoorWindow: 'early-morning',
        cookingFuel: 'lpg',
        hasPurifier: true,
        language: 'mr',
      }),
    );
    expect(loadSavedProfile()).toEqual({
      sensitivityGroups: ['children'],
      commuteMode: 'cycling',
      commuteDistanceKm: 6,
      preferredOutdoorWindow: 'early-morning',
      cookingFuel: 'lpg',
      hasPurifier: true,
      language: 'mr',
      customContext: '',
    });

    // Future incompatible schema version falls back safely
    window.localStorage.setItem(
      STORAGE_KEYS.location,
      JSON.stringify({
        version: STORAGE_SCHEMA_VERSION + 10,
        data: { id: 'future', name: 'Future', region: '', country: '', lat: 20, lon: 78 },
      }),
    );
    expect(loadSavedLocation()).toEqual(DEFAULT_LOCATION);
  });

  it('rejects malformed or empty pledge arrays', () => {
    window.localStorage.setItem(STORAGE_KEYS.pledges, JSON.stringify([]));
    expect(loadSavedPledges()).toEqual(INITIAL_PLEDGES);

    window.localStorage.setItem(
      STORAGE_KEYS.pledges,
      JSON.stringify([
        {
          id: 'bad-pledge',
          title: 'Hi', // below min length 5
          category: 'InvalidCategory',
          estimatedCo2Impact: '',
          completed: 'yes', // wrong type
          updatedAtIso: '',
        },
      ]),
    );
    expect(loadSavedPledges()).toEqual(INITIAL_PLEDGES);
  });

  it('handles localStorage access errors and quota exceeded errors gracefully', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked storage access', 'SecurityError');
    });
    expect(loadSavedLocation()).toEqual(DEFAULT_LOCATION);
    expect(loadSavedProfile()).toEqual(DEFAULT_PROFILE);
    expect(loadSavedPledges()).toEqual(INITIAL_PLEDGES);

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    expect(saveLocation(DEFAULT_LOCATION)).toBe(false);
    expect(saveProfile(DEFAULT_PROFILE)).toBe(false);
    expect(savePledges(INITIAL_PLEDGES)).toBe(false);
  });
});
