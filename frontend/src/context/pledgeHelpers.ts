import type { HouseholdPledge } from '@vayu/shared';

/** Default weekly commute trips used to initialize the What-If simulator. */
export const DEFAULT_TRIPS_PER_WEEK = 10;

/**
 * Immutably toggles completion state of a single household pledge by ID.
 *
 * @param items - Existing pledge list.
 * @param id - Target pledge identifier.
 * @returns Updated pledge list with refreshed ISO timestamp on the toggled item.
 * @complexity Time: O(n), Space: O(n).
 */
export function togglePledgeById(
  items: readonly HouseholdPledge[],
  id: string,
): HouseholdPledge[] {
  const updatedAtIso = new Date().toISOString();
  const next: HouseholdPledge[] = [];
  for (const item of items) {
    if (item.id === id) {
      next.push({
        id: item.id,
        title: item.title,
        category: item.category,
        estimatedCo2Impact: item.estimatedCo2Impact,
        completed: !item.completed,
        updatedAtIso,
      });
    } else {
      next.push(item);
    }
  }
  return next;
}

/**
 * Constructs a newly completed custom household clean-air pledge.
 *
 * @param title - User-entered pledge title.
 * @param category - Pledge domain category.
 * @returns Newly created `HouseholdPledge` object.
 * @complexity Time: O(1), Space: O(1).
 */
export function createCustomPledge(
  title: string,
  category: HouseholdPledge['category'],
): HouseholdPledge {
  return {
    id: `custom-${Date.now()}`,
    title,
    category,
    estimatedCo2Impact: 'Custom household clean-air action',
    completed: true,
    updatedAtIso: new Date().toISOString(),
  };
}
