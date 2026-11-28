import { z } from 'zod';
import { LocationPointSchema } from './air.schema';

/** Validated sensitivity group identifiers. */
export const SensitivityGroupSchema = z.enum([
  'general-adult',
  'children',
  'seniors',
  'asthma-respiratory',
  'outdoor-runner',
  'remote-worker',
]);

/** Validated urban transport mode identifiers. */
export const TransportModeIdSchema = z.enum([
  'metro-rail',
  'city-bus',
  'walking',
  'cycling',
  'electric-two-wheeler',
  'carpool-3',
  'auto-rickshaw',
  'solo-petrol-car',
]);

/** Validated supported BCP-47 languages for localized daily routines. */
export const SupportedLanguageSchema = z.enum(['en', 'hi', 'mr', 'ta', 'bn']);

/** Validated household profile payload submitted to `/api/routine/generate`. */
export const HouseholdProfileSchema = z
  .object({
    sensitivityGroups: z.array(SensitivityGroupSchema).min(1).max(6),
    commuteMode: TransportModeIdSchema,
    commuteDistanceKm: z.number().finite().min(0.5).max(120),
    preferredOutdoorWindow: z.enum(['early-morning', 'midday', 'evening']),
    cookingFuel: z.enum(['lpg', 'induction', 'biomass-kerosene']),
    hasPurifier: z.boolean(),
    language: SupportedLanguageSchema,
    customContext: z.string().max(200).optional(),
  })
  .strict();

/** Community action pledge category schema. */
export const PledgeCategorySchema = z.enum([
  'Commute',
  'Indoor Air',
  'Household Energy',
  'Community',
]);

/** Validated locally persisted household clean-air pledge record. */
export const HouseholdPledgeSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().trim().min(5).max(160),
  category: PledgeCategorySchema,
  estimatedCo2Impact: z.string().max(240),
  completed: z.boolean(),
  updatedAtIso: z.string().max(64),
});

/** Current browser storage schema version. */
export const STORAGE_SCHEMA_VERSION = 1;

/** Versioned envelope schema for localStorage profile persistence. */
export const StoredProfileEnvelopeSchema = z.object({
  version: z.literal(STORAGE_SCHEMA_VERSION),
  data: HouseholdProfileSchema,
});

/** Versioned envelope schema for localStorage location persistence. */
export const StoredLocationEnvelopeSchema = z.object({
  version: z.literal(STORAGE_SCHEMA_VERSION),
  data: LocationPointSchema,
});

/** Versioned envelope schema for localStorage pledge list persistence. */
export const StoredPledgesEnvelopeSchema = z.object({
  version: z.literal(STORAGE_SCHEMA_VERSION),
  data: z.array(HouseholdPledgeSchema).max(100),
});
