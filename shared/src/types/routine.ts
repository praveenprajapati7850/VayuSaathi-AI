import type { AqiClassificationBasis, CpcbCategory } from './air';
import type { SupportedLanguage } from './profile';

/** Confidence rating attached to each "Why This, Why Now?" recommendation card. */
export type ConfidenceLevel = 'High' | 'Moderate' | 'Low';

/** Explainable recommendation card grounded in live AQI, forecast windows, and household profile. */
export interface WhyThisWhyNowItem {
  id: string;
  actionTitle: string;
  whyThis: string;
  whyNow: string;
  whatIsImpact: string;
  evidenceBasis: string;
  householdFit: string;
  assumptions: string;
  confidenceLevel: ConfidenceLevel;
  limitations: string;
  priority: 'High' | 'Medium' | 'Low';
}

/** Time-boxed activity guidance slot in a personalized daily routine. */
export interface RoutineScheduleSlot {
  timeWindow: string;
  activity: string;
  guidance: string;
  exposureNote: string;
  indoorOutdoor: 'Indoor' | 'Outdoor' | 'Transit';
}

/** Validated structured daily routine plan returned by Gemini or deterministic fallback. */
export interface PersonalizedPlanResult {
  headline: string;
  language: SupportedLanguage;
  cautionNotice: string;
  whyThisWhyNowCards: WhyThisWhyNowItem[];
  scheduleSlots: RoutineScheduleSlot[];
  indoorPriorityTip: string;
  commutePriorityTip: string;
}

/** Deterministic environmental facts attached to every routine response. */
export interface RoutineGroundedFacts {
  locationName: string;
  aqi: number | null;
  category: CpcbCategory;
  classificationBasis: AqiClassificationBasis;
  classificationLabel: string;
  sourceLabel: string;
  fetchedAtIso: string;
  dataFreshnessNote: string;
  dominantPollutant: string | null;
  ambientPm25Available: boolean;
  bestWindowLabel: string | null;
  hasLowerExposureOutdoorWindow: boolean;
  exposureReductionPct: number | null;
}

/** Full API response payload returned by `POST /api/routine/generate`. */
export interface RoutineGenerationResponse {
  plan: PersonalizedPlanResult;
  generationMode: 'gemini-structured' | 'deterministic-fallback';
  modelUsed: string | null;
  fallbackReason?: string | undefined;
  groundedFacts: RoutineGroundedFacts;
}
