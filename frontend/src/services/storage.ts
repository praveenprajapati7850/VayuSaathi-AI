import {
  DEFAULT_LOCATION,
  STORAGE_SCHEMA_VERSION,
  StoredLocationEnvelopeSchema,
  StoredPledgesEnvelopeSchema,
  StoredProfileEnvelopeSchema,
  type HouseholdPledge,
  type HouseholdProfile,
  type LocationPoint,
} from '@vayu/shared';

const PROFILE_STORAGE_KEY = 'vayusaathi_profile_v1';
const LOCATION_STORAGE_KEY = 'vayusaathi_location_v1';
const PLEDGES_STORAGE_KEY = 'vayusaathi_pledges_v1';

/** Default initial household profile when no valid saved state exists in browser storage. */
export const DEFAULT_HOUSEHOLD_PROFILE: Readonly<HouseholdProfile> =
  Object.freeze<HouseholdProfile>({
    sensitivityGroups: ['general-adult'],
    commuteMode: 'solo-petrol-car',
    commuteDistanceKm: 12,
    preferredOutdoorWindow: 'early-morning',
    cookingFuel: 'lpg',
    hasPurifier: false,
    language: 'en',
    customContext: '',
  });

/** Curated default clean-air household pledges seeded on first visit. */
export const DEFAULT_PLEDGES: readonly HouseholdPledge[] = Object.freeze([
  Object.freeze({
    id: 'pledge-transit-2d',
    title: 'Shift at least 2 weekly commutes from private motor to Metro/Bus',
    category: 'Commute',
    estimatedCo2Impact: 'Modeled operational CO₂ reduction depends on corridor distance',
    completed: false,
    updatedAtIso: '2026-01-01T00:00:00.000Z',
  }),
  Object.freeze({
    id: 'pledge-kitchen-exhaust',
    title: 'Run kitchen chimney/exhaust during every cooking session + 15 min after',
    category: 'Indoor Air',
    estimatedCo2Impact: 'Reduces indoor cooking PM2.5 buildup at zero hardware cost',
    completed: true,
    updatedAtIso: '2026-01-01T00:00:00.000Z',
  }),
  Object.freeze({
    id: 'pledge-no-dry-sweep',
    title: 'Switch from dry sweeping to damp mopping on Poor/Very Poor AQI days',
    category: 'Indoor Air',
    estimatedCo2Impact: 'Limits coarse dust & PM10 resuspension indoors',
    completed: false,
    updatedAtIso: '2026-01-01T00:00:00.000Z',
  }),
  Object.freeze({
    id: 'pledge-no-open-burn',
    title: 'Never burn dry leaves or household waste; report local waste burning',
    category: 'Community',
    estimatedCo2Impact: 'Avoids acute neighborhood PM2.5 and dioxin plumes',
    completed: false,
    updatedAtIso: '2026-01-01T00:00:00.000Z',
  }),
]);

function getStorage(customStorage?: Storage): Storage | null {
  if (customStorage !== undefined) return customStorage;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function readJson(key: string, storage: Storage | null): unknown {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, payload: unknown, storage: Storage | null): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads and Zod-validates the saved household profile, falling back cleanly on corrupt/missing storage.
 *
 * @param customStorage - Optional injectable `Storage` for deterministic unit tests.
 * @returns Validated {@link HouseholdProfile}.
 */
export function loadSavedProfile(customStorage?: Storage): HouseholdProfile {
  const raw = readJson(PROFILE_STORAGE_KEY, getStorage(customStorage));
  const parsed = StoredProfileEnvelopeSchema.safeParse(raw);
  return parsed.success ? parsed.data.data : { ...DEFAULT_HOUSEHOLD_PROFILE };
}

/**
 * Persists a household profile under a versioned storage envelope.
 *
 * @param profile - Household profile to persist.
 * @param customStorage - Optional injectable `Storage`.
 * @returns True if storage write succeeded.
 */
export function saveProfile(profile: HouseholdProfile, customStorage?: Storage): boolean {
  return writeJson(
    PROFILE_STORAGE_KEY,
    { version: STORAGE_SCHEMA_VERSION, data: profile },
    getStorage(customStorage),
  );
}

/**
 * Loads and Zod-validates the saved active city, falling back to New Delhi.
 *
 * @param customStorage - Optional injectable `Storage`.
 * @returns Validated {@link LocationPoint}.
 */
export function loadSavedLocation(customStorage?: Storage): LocationPoint {
  const raw = readJson(LOCATION_STORAGE_KEY, getStorage(customStorage));
  const parsed = StoredLocationEnvelopeSchema.safeParse(raw);
  return parsed.success ? parsed.data.data : { ...DEFAULT_LOCATION };
}

/**
 * Persists the active city selection under a versioned storage envelope.
 *
 * @param location - City to save.
 * @param customStorage - Optional injectable `Storage`.
 * @returns True if storage write succeeded.
 */
export function saveLocation(location: LocationPoint, customStorage?: Storage): boolean {
  return writeJson(
    LOCATION_STORAGE_KEY,
    { version: STORAGE_SCHEMA_VERSION, data: location },
    getStorage(customStorage),
  );
}

/**
 * Loads and Zod-validates locally persisted household clean-air pledges.
 *
 * @param customStorage - Optional injectable `Storage`.
 * @returns Validated array of {@link HouseholdPledge}.
 */
export function loadSavedPledges(customStorage?: Storage): HouseholdPledge[] {
  const raw = readJson(PLEDGES_STORAGE_KEY, getStorage(customStorage));
  const parsed = StoredPledgesEnvelopeSchema.safeParse(raw);
  return parsed.success ? parsed.data.data : [...DEFAULT_PLEDGES];
}

/**
 * Persists household clean-air pledges under a versioned storage envelope.
 *
 * @param pledges - Pledge list to persist.
 * @param customStorage - Optional injectable `Storage`.
 * @returns True if storage write succeeded.
 */
export function savePledges(
  pledges: readonly HouseholdPledge[],
  customStorage?: Storage,
): boolean {
  return writeJson(
    PLEDGES_STORAGE_KEY,
    { version: STORAGE_SCHEMA_VERSION, data: pledges },
    getStorage(customStorage),
  );
}
