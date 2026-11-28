import { z } from 'zod';
import {
  HouseholdPledgeSchema,
  HouseholdProfileSchema,
  LocationPointSchema,
  type HouseholdPledge,
  type HouseholdProfile,
  type LocationPoint,
} from '../types/vayu';
import { DEFAULT_LOCATION } from './apiClient';

export const STORAGE_SCHEMA_VERSION = 2;

export const STORAGE_KEYS = {
  location: 'vayusaathi:location:v1',
  profile: 'vayusaathi:profile:v1',
  pledges: 'vayusaathi:pledges:v1',
} as const;

export const DEFAULT_PROFILE: HouseholdProfile = {
  sensitivityGroups: ['general-adult', 'children'],
  commuteMode: 'solo-petrol-car',
  commuteDistanceKm: 12,
  preferredOutdoorWindow: 'early-morning',
  cookingFuel: 'lpg',
  hasPurifier: false,
  language: 'en',
  customContext: '',
};

export const INITIAL_PLEDGES: HouseholdPledge[] = [
  {
    id: 'pledge-metro-2x',
    title: 'Shift at least 2 solo car commutes per week to Metro, bus, or carpool',
    category: 'Commute',
    estimatedCo2Impact: '~5.6–8.4 kg CO₂ saved/week (for 10–15 km route)',
    completed: false,
    updatedAtIso: '',
  },
  {
    id: 'pledge-kitchen-exhaust',
    title: 'Run kitchen exhaust fan and cover pots during every LPG cooking session',
    category: 'Indoor Air',
    estimatedCo2Impact: 'Captures stove-side NO₂ and frying aerosols before room-wide dispersion',
    completed: false,
    updatedAtIso: '',
  },
  {
    id: 'pledge-damp-mop',
    title: 'Switch from dry brooming to damp microfiber mopping on Poor AQI days',
    category: 'Indoor Air',
    estimatedCo2Impact: 'Avoids coarse dust (PM10) resuspension in living spaces',
    completed: false,
    updatedAtIso: '',
  },
  {
    id: 'pledge-no-waste-burn',
    title: 'Never burn garden leaves or household waste; compost or use municipal pickup',
    category: 'Community',
    estimatedCo2Impact: 'Eliminates acute local PM2.5 & black carbon plumes',
    completed: false,
    updatedAtIso: '',
  },
  {
    id: 'pledge-timed-vent',
    title: 'Cross-ventilate rooms strictly during the lowest forecast AQI hour',
    category: 'Household Energy',
    estimatedCo2Impact: 'Lowers purifier filter load and outdoor smoke ingress',
    completed: false,
    updatedAtIso: '',
  },
];

const VersionedEnvelopeSchema = z.object({
  version: z.number().int().positive(),
  data: z.unknown(),
});

function safeReadStorage(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWriteStorage(key: string, data: unknown): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(
      key,
      JSON.stringify({ version: STORAGE_SCHEMA_VERSION, data }),
    );
    return true;
  } catch {
    // Gracefully handle QuotaExceededError or restricted storage contexts
    return false;
  }
}

/**
 * Unwraps either a v2 versioned storage envelope or a legacy v1 raw JSON payload.
 * Rejects future incompatible schema versions (> STORAGE_SCHEMA_VERSION).
 */
function unwrapStoredPayload(rawJson: string): { ok: true; payload: unknown } | { ok: false } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false };
  }

  const envelope = VersionedEnvelopeSchema.safeParse(parsed);
  if (envelope.success) {
    if (envelope.data.version > STORAGE_SCHEMA_VERSION) {
      return { ok: false };
    }
    return { ok: true, payload: envelope.data.data };
  }

  // Legacy unversioned v1 payload
  return { ok: true, payload: parsed };
}

const StoredLocationSchema = LocationPointSchema.extend({
  id: z.string().trim().min(1).max(80).default('saved'),
  name: z.string().trim().min(1).max(100),
  region: z.string().trim().max(100).default(''),
  country: z.string().trim().max(80).default(''),
  lat: z.number().finite().min(-90).max(90),
  lon: z.number().finite().min(-180).max(180),
  timezone: z.string().trim().max(64).optional(),
});

export function loadSavedLocation(): LocationPoint {
  const raw = safeReadStorage(STORAGE_KEYS.location);
  if (!raw) return DEFAULT_LOCATION;

  const unwrapped = unwrapStoredPayload(raw);
  if (!unwrapped.ok) return DEFAULT_LOCATION;

  const validated = StoredLocationSchema.safeParse(unwrapped.payload);
  return validated.success ? validated.data : DEFAULT_LOCATION;
}

export function saveLocation(location: LocationPoint): boolean {
  const validated = StoredLocationSchema.safeParse(location);
  if (!validated.success) return false;
  return safeWriteStorage(STORAGE_KEYS.location, validated.data);
}

export function loadSavedProfile(): HouseholdProfile {
  const raw = safeReadStorage(STORAGE_KEYS.profile);
  if (!raw) return DEFAULT_PROFILE;

  const unwrapped = unwrapStoredPayload(raw);
  if (!unwrapped.ok) return DEFAULT_PROFILE;

  if (
    typeof unwrapped.payload !== 'object' ||
    unwrapped.payload === null ||
    Array.isArray(unwrapped.payload)
  ) {
    return DEFAULT_PROFILE;
  }

  // Merge missing optional fields with defaults while strictly validating every field against Zod
  const mergedCandidate = {
    ...DEFAULT_PROFILE,
    ...(unwrapped.payload as Record<string, unknown>),
  };

  const validated = HouseholdProfileSchema.safeParse(mergedCandidate);
  return validated.success ? validated.data : DEFAULT_PROFILE;
}

export function saveProfile(profile: HouseholdProfile): boolean {
  const validated = HouseholdProfileSchema.safeParse(profile);
  if (!validated.success) return false;
  return safeWriteStorage(STORAGE_KEYS.profile, validated.data);
}

const PledgeListSchema = z.array(HouseholdPledgeSchema).max(50);

export function loadSavedPledges(): HouseholdPledge[] {
  const raw = safeReadStorage(STORAGE_KEYS.pledges);
  if (!raw) return INITIAL_PLEDGES;

  const unwrapped = unwrapStoredPayload(raw);
  if (!unwrapped.ok) return INITIAL_PLEDGES;

  const validated = PledgeListSchema.safeParse(unwrapped.payload);
  if (!validated.success || validated.data.length === 0) {
    return INITIAL_PLEDGES;
  }
  return validated.data;
}

export function savePledges(pledges: HouseholdPledge[]): boolean {
  const validated = PledgeListSchema.safeParse(pledges);
  if (!validated.success) return false;
  return safeWriteStorage(STORAGE_KEYS.pledges, validated.data);
}
