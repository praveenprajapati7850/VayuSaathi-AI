import {
  DOCUMENTED_EMISSION_FACTORS,
  TRANSPORT_MODE_ORDER,
  type CookingFuelType,
  type HouseholdPledge,
  type HouseholdProfile,
  type SupportedLanguage,
  type TransportModeId,
  type VentilationHabit,
} from '@vayu/shared';

const COOKING_FUELS = new Set<CookingFuelType>(['lpg', 'induction', 'biomass-kerosene']);
const VENTILATION_HABITS = new Set<VentilationHabit>([
  'closed-ac',
  'exhaust-only',
  'cross-ventilation',
]);
const LANGUAGES = new Set<SupportedLanguage>(['en', 'hi', 'mr', 'ta', 'bn']);
const OUTDOOR_WINDOWS = new Set<HouseholdProfile['preferredOutdoorWindow']>([
  'early-morning',
  'midday',
  'evening',
]);
const PLEDGE_CATEGORIES = new Set<HouseholdPledge['category']>([
  'Commute',
  'Indoor Air',
  'Household Energy',
  'Community',
]);

/**
 * Ordered list of all supported transport modes paired with their display labels.
 *
 * @returns Readonly array of `{ id, label }` options.
 * @complexity O(1)
 */
export function getTransportModeOptions(): ReadonlyArray<{
  id: TransportModeId;
  label: string;
}> {
  return TRANSPORT_MODE_ORDER.map((id) => ({
    id,
    label: DOCUMENTED_EMISSION_FACTORS[id].label,
  }));
}

/**
 * Safely parses a `<select>` string value into a validated `TransportModeId`.
 *
 * @param raw - Raw DOM select value.
 * @param fallback - Value returned when `raw` is not a recognized mode.
 * @returns Validated `TransportModeId`.
 * @complexity O(1)
 */
export function parseTransportModeId(
  raw: string,
  fallback: TransportModeId,
): TransportModeId {
  for (const id of TRANSPORT_MODE_ORDER) {
    if (id === raw) return id;
  }
  return fallback;
}

/**
 * Safely parses a `<select>` string value into a validated `CookingFuelType`.
 *
 * @param raw - Raw DOM select value.
 * @param fallback - Value returned when `raw` is unrecognized.
 * @returns Validated `CookingFuelType`.
 * @complexity O(1)
 */
export function parseCookingFuel(
  raw: string,
  fallback: CookingFuelType,
): CookingFuelType {
  for (const item of COOKING_FUELS) {
    if (item === raw) return item;
  }
  return fallback;
}

/**
 * Safely parses a `<select>` string value into a validated `VentilationHabit`.
 *
 * @param raw - Raw DOM select value.
 * @param fallback - Value returned when `raw` is unrecognized.
 * @returns Validated `VentilationHabit`.
 * @complexity O(1)
 */
export function parseVentilationHabit(
  raw: string,
  fallback: VentilationHabit,
): VentilationHabit {
  for (const item of VENTILATION_HABITS) {
    if (item === raw) return item;
  }
  return fallback;
}

/**
 * Safely parses a `<select>` string value into a validated `SupportedLanguage`.
 *
 * @param raw - Raw DOM select value.
 * @param fallback - Value returned when `raw` is unrecognized.
 * @returns Validated `SupportedLanguage`.
 * @complexity O(1)
 */
export function parseSupportedLanguage(
  raw: string,
  fallback: SupportedLanguage,
): SupportedLanguage {
  for (const item of LANGUAGES) {
    if (item === raw) return item;
  }
  return fallback;
}

/**
 * Safely parses a `<select>` string value into a preferred outdoor window.
 *
 * @param raw - Raw DOM select value.
 * @param fallback - Value returned when `raw` is unrecognized.
 * @returns Validated outdoor window key.
 * @complexity O(1)
 */
export function parseOutdoorWindow(
  raw: string,
  fallback: HouseholdProfile['preferredOutdoorWindow'],
): HouseholdProfile['preferredOutdoorWindow'] {
  for (const item of OUTDOOR_WINDOWS) {
    if (item === raw) return item;
  }
  return fallback;
}

/**
 * Safely parses a `<select>` string value into a `HouseholdPledge['category']`.
 *
 * @param raw - Raw DOM select value.
 * @param fallback - Value returned when `raw` is unrecognized.
 * @returns Validated pledge category.
 * @complexity O(1)
 */
export function parsePledgeCategory(
  raw: string,
  fallback: HouseholdPledge['category'],
): HouseholdPledge['category'] {
  for (const item of PLEDGE_CATEGORIES) {
    if (item === raw) return item;
  }
  return fallback;
}
