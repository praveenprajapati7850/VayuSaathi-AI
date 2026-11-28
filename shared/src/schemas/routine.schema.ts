import { z } from 'zod';
import {
  AqiClassificationBasisSchema,
  CpcbCategorySchema,
  LocationPointSchema,
} from './air.schema';
import { HouseholdProfileSchema, SupportedLanguageSchema } from './profile.schema';

/** Confidence rating attached to each "Why This, Why Now?" recommendation card. */
export const ConfidenceLevelSchema = z.enum(['High', 'Moderate', 'Low']);

/** Explainable recommendation card grounded in live AQI, forecast windows, and household profile. */
export const WhyThisWhyNowSchema = z.object({
  id: z.string().min(1),
  actionTitle: z.string().min(1),
  whyThis: z.string().min(1),
  whyNow: z.string().min(1),
  whatIsImpact: z.string().min(1),
  evidenceBasis: z.string().min(1),
  householdFit: z.string().min(1),
  assumptions: z.string().min(1),
  confidenceLevel: ConfidenceLevelSchema,
  limitations: z.string().min(1),
  priority: z.enum(['High', 'Medium', 'Low']),
});

/** Time-boxed activity guidance slot in a personalized daily routine. */
export const RoutineScheduleSlotSchema = z.object({
  timeWindow: z.string().min(1),
  activity: z.string().min(1),
  guidance: z.string().min(1),
  exposureNote: z.string().min(1),
  indoorOutdoor: z.enum(['Indoor', 'Outdoor', 'Transit']),
});

/** Validated structured daily routine plan returned by Gemini or deterministic fallback. */
export const PersonalizedPlanSchema = z.object({
  headline: z.string().min(1),
  language: SupportedLanguageSchema,
  cautionNotice: z.string().min(1),
  whyThisWhyNowCards: z.array(WhyThisWhyNowSchema).min(2).max(4),
  scheduleSlots: z.array(RoutineScheduleSlotSchema).min(3).max(6),
  indoorPriorityTip: z.string().min(1),
  commutePriorityTip: z.string().min(1),
});

/** Request body contract for `POST /api/routine/generate`. */
export const RoutineRequestBodySchema = z
  .object({
    location: LocationPointSchema.strict(),
    profile: HouseholdProfileSchema,
  })
  .strict();

/** Full API response contract returned by `POST /api/routine/generate`. */
export const RoutineGenerationResponseSchema = z.object({
  plan: PersonalizedPlanSchema,
  generationMode: z.enum(['gemini-structured', 'deterministic-fallback']),
  modelUsed: z.string().nullable(),
  fallbackReason: z.string().optional(),
  groundedFacts: z.object({
    locationName: z.string(),
    aqi: z.number().nullable(),
    category: CpcbCategorySchema,
    classificationBasis: AqiClassificationBasisSchema,
    classificationLabel: z.string(),
    sourceLabel: z.string(),
    fetchedAtIso: z.string(),
    dataFreshnessNote: z.string(),
    dominantPollutant: z.string().nullable(),
    ambientPm25Available: z.boolean(),
    bestWindowLabel: z.string().nullable(),
    hasLowerExposureOutdoorWindow: z.boolean(),
    exposureReductionPct: z.number().nullable(),
  }),
});

/** Health check response contract returned by `GET /api/health`. */
export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
  timestampIso: z.string(),
  geminiConfigured: z.boolean(),
  openAqConfigured: z.boolean(),
  cache: z.object({
    airQuality: z.object({
      size: z.number().int().nonnegative(),
      maxEntries: z.number().int().positive(),
      hits: z.number().int().nonnegative(),
      misses: z.number().int().nonnegative(),
      evictions: z.number().int().nonnegative(),
      expirations: z.number().int().nonnegative(),
      hitRatePct: z.number(),
    }),
    routine: z.object({
      size: z.number().int().nonnegative(),
      maxEntries: z.number().int().positive(),
      hits: z.number().int().nonnegative(),
      misses: z.number().int().nonnegative(),
      evictions: z.number().int().nonnegative(),
      expirations: z.number().int().nonnegative(),
      hitRatePct: z.number(),
    }),
  }),
});
