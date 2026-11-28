import type { TransportModeId } from './commute';
import type { CookingFuelType } from './indoor';

/** Household vulnerability and activity profile tags. */
export type SensitivityGroup =
  | 'general-adult'
  | 'children'
  | 'seniors'
  | 'asthma-respiratory'
  | 'outdoor-runner'
  | 'remote-worker';

/** Supported BCP-47 language codes for personalized daily routine output. */
export type SupportedLanguage = 'en' | 'hi' | 'mr' | 'ta' | 'bn';

/** Preferred daily window for non-essential outdoor tasks. */
export type PreferredOutdoorWindow = 'early-morning' | 'midday' | 'evening';

/** Household profile submitted to `/api/routine/generate` and persisted locally. */
export interface HouseholdProfile {
  sensitivityGroups: SensitivityGroup[];
  commuteMode: TransportModeId;
  commuteDistanceKm: number;
  preferredOutdoorWindow: PreferredOutdoorWindow;
  cookingFuel: CookingFuelType;
  hasPurifier: boolean;
  language: SupportedLanguage;
  customContext?: string | undefined;
}

/** Community action pledge category. */
export type PledgeCategory = 'Commute' | 'Indoor Air' | 'Household Energy' | 'Community';

/** Locally persisted household clean-air pledge record. */
export interface HouseholdPledge {
  id: string;
  title: string;
  category: PledgeCategory;
  estimatedCo2Impact: string;
  completed: boolean;
  updatedAtIso: string;
}

/** Primary application navigation tab identifiers. */
export type NavTabId =
  'dashboard' | 'planner' | 'indoor' | 'commute' | 'simulator' | 'community';
