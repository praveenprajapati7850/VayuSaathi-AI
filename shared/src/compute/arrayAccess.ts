/**
 * Safely reads an element from a dense array at a verified index under
 * `noUncheckedIndexedAccess` without unsafe `!` non-null assertions or `as` casts.
 *
 * @param items - Dense readonly array.
 * @param index - Zero-based element index.
 * @returns Element at `index`.
 * @throws {RangeError} When `index` is out of bounds or addresses an empty slot.
 * @complexity Time: O(1), Space: O(1).
 */
export function atIndex<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) {
    throw new RangeError(`Index ${index} out of bounds for length ${items.length}.`);
  }
  return item;
}
