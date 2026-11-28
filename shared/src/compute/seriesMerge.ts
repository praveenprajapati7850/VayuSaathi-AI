import { atIndex } from './arrayAccess';

/** Any timestamped record carrying an ISO-8601 `timeIso` key. */
export interface TimestampedRecord {
  readonly timeIso: string;
}

/**
 * Indexes a time-series array into a `Map<timeIso, T>` once in O(n) time so downstream
 * timestamp lookups run in O(1) instead of O(n) `Array.find` inside loops.
 *
 * @param records - Timestamped records to index (last entry wins on duplicate keys).
 * @returns Map keyed by `timeIso`.
 * @complexity Time: O(n), Space: O(n).
 */
export function indexSeriesByTimestamp<T extends TimestampedRecord>(
  records: readonly T[],
): Map<string, T> {
  const index = new Map<string, T>();
  for (const record of records) {
    index.set(record.timeIso, record);
  }
  return index;
}

/**
 * Merges two chronologically sorted time-series arrays into a single sorted array in
 * linear time using a two-pointer scan. When both arrays contain the same timestamp,
 * `mergeOverlap` reconciles them without duplicates.
 *
 * @param primary - First chronologically sorted array (by lexicographical/ISO timestamp).
 * @param secondary - Second chronologically sorted array.
 * @param mergeOverlap - Reconciler invoked when both arrays contain the exact same `timeIso`.
 * @returns Merged chronologically sorted array.
 * @complexity Time: O(n + m), Space: O(n + m) (improves over concat + sort O((n+m) log(n+m))).
 */
export function mergeSortedTimeSeries<T extends TimestampedRecord>(
  primary: readonly T[],
  secondary: readonly T[],
  mergeOverlap: (left: T, right: T) => T = (left) => left,
): T[] {
  const merged: T[] = [];
  let i = 0;
  let j = 0;

  while (i < primary.length && j < secondary.length) {
    const left = atIndex(primary, i);
    const right = atIndex(secondary, j);

    if (left.timeIso < right.timeIso) {
      merged.push(left);
      i += 1;
    } else if (right.timeIso < left.timeIso) {
      merged.push(right);
      j += 1;
    } else {
      merged.push(mergeOverlap(left, right));
      i += 1;
      j += 1;
    }
  }

  for (; i < primary.length; i++) merged.push(atIndex(primary, i));
  for (; j < secondary.length; j++) merged.push(atIndex(secondary, j));

  return merged;
}
