import { describe, expect, it } from 'vitest';
import {
  atIndex,
  BinaryHeap,
  computeSlidingWindowMax,
  computeSlidingWindowMin,
  CoordinateQuerySchema,
  err,
  HouseholdProfileSchema,
  indexSeriesByTimestamp,
  isErr,
  isOk,
  LocationSearchQuerySchema,
  mergeSortedTimeSeries,
  ok,
  PersonalizedPlanSchema,
  PrefixTrie,
  selectTopK,
} from '../../src';

describe('atIndex Dense Array Access', () => {
  it('returns valid element and throws RangeError out of bounds', () => {
    expect(atIndex(['a', 'b'], 1)).toBe('b');
    expect(() => atIndex(['a'], 2)).toThrow(RangeError);
  });
});

describe('Monotonic Deque Sliding Window Extrema', () => {
  it('computes exact sliding-window max and min and handles invalid window bounds', () => {
    expect(computeSlidingWindowMax([1, 3, -1, -3, 5, 3, 6, 7], 3)).toEqual([
      3, 3, 5, 5, 6, 7,
    ]);
    expect(computeSlidingWindowMin([1, 3, -1, -3, 5, 3, 6, 7], 3)).toEqual([
      -1, -3, -3, -3, 3, 3,
    ]);
    expect(computeSlidingWindowMax([5, 4, 3, 2, 1], 2)).toEqual([5, 4, 3, 2]);
    expect(computeSlidingWindowMin([1, 2, 3, 4, 5], 2)).toEqual([1, 2, 3, 4]);
    expect(computeSlidingWindowMax([], 2)).toEqual([]);
    expect(computeSlidingWindowMax([1, 2], 0)).toEqual([]);
    expect(computeSlidingWindowMax([1, 2], 1.5)).toEqual([]);
    expect(computeSlidingWindowMax([1, 2], 3)).toEqual([]);
    expect(computeSlidingWindowMin([], 2)).toEqual([]);
    expect(computeSlidingWindowMin([1, 2], 0)).toEqual([]);
    expect(computeSlidingWindowMin([1, 2], 3)).toEqual([]);
  });
});

describe('BinaryHeap & Bounded selectTopK', () => {
  it('maintains heap invariants across push, peek, pop, and empty heap edge cases', () => {
    const heap = new BinaryHeap<number>((a, b) => a - b);
    expect(heap.size).toBe(0);
    expect(heap.peek()).toBeUndefined();
    expect(heap.pop()).toBeUndefined();

    for (const v of [15, 3, 22, 1, 9, 7, 2, 18, 4]) {
      heap.push(v);
    }
    expect(heap.size).toBe(9);
    expect(heap.peek()).toBe(1);

    const drained: number[] = [];
    while (heap.size > 0) {
      const item = heap.pop();
      if (item !== undefined) drained.push(item);
    }
    expect(drained).toEqual([1, 2, 3, 4, 7, 9, 15, 18, 22]);
  });

  it('selects top-k items sorted ascending and handles k <= 0, k > n, and empty inputs', () => {
    const cmp = (a: number, b: number) => a - b;
    expect(selectTopK([10, 4, 8, 1, 9, 2, 6], 3, cmp)).toEqual([1, 2, 4]);
    expect(selectTopK([5, 2], 5, cmp)).toEqual([2, 5]);
    expect(selectTopK([5, 2], 0, cmp)).toEqual([]);
    expect(selectTopK([5, 2], -1, cmp)).toEqual([]);
    expect(selectTopK([5, 2], 1.5, cmp)).toEqual([]);
    expect(selectTopK([], 3, cmp)).toEqual([]);
  });
});

describe('PrefixTrie Autocomplete', () => {
  it('indexes full phrases and word tokens for case-insensitive O(m) prefix lookup', () => {
    const trie = new PrefixTrie<{ id: string; name: string }>();
    const delhi = { id: 'delhi', name: 'New Delhi' };
    const mumbai = { id: 'mumbai', name: 'Mumbai' };
    const bengaluru = { id: 'blr', name: 'Bengaluru' };

    trie.insert(['New Delhi', 'Delhi NCR', '   '], delhi);
    trie.insert(['Mumbai', 'Maharashtra'], mumbai);
    trie.insert(['Bengaluru', 'Karnataka'], bengaluru);

    expect(trie.searchPrefix('')).toEqual([delhi, mumbai, bengaluru]);
    expect(trie.searchPrefix('   ')).toEqual([delhi, mumbai, bengaluru]);
    expect(trie.searchPrefix('del')).toEqual([delhi]);
    expect(trie.searchPrefix('NEW')).toEqual([delhi]);
    expect(trie.searchPrefix('ncr')).toEqual([delhi]);
    expect(trie.searchPrefix('mum')).toEqual([mumbai]);
    expect(trie.searchPrefix('xyz')).toEqual([]);
  });
});

describe('Time-Series Map Indexing & Two-Pointer Merge', () => {
  it('indexes records in O(n) and merges sorted series in O(n+m) with overlap reconciliation', () => {
    const left = [
      { timeIso: '2026-11-28T01:00:00Z', val: 10 },
      { timeIso: '2026-11-28T03:00:00Z', val: 30 },
      { timeIso: '2026-11-28T05:00:00Z', val: 50 },
    ];
    const right = [
      { timeIso: '2026-11-28T02:00:00Z', val: 20 },
      { timeIso: '2026-11-28T03:00:00Z', val: 99 },
      { timeIso: '2026-11-28T06:00:00Z', val: 60 },
    ];

    const indexed = indexSeriesByTimestamp(left);
    expect(indexed.get('2026-11-28T03:00:00Z')?.val).toBe(30);

    const defaultMerged = mergeSortedTimeSeries(left, right);
    expect(defaultMerged.map((r) => `${r.timeIso}:${r.val}`)).toEqual([
      '2026-11-28T01:00:00Z:10',
      '2026-11-28T02:00:00Z:20',
      '2026-11-28T03:00:00Z:30',
      '2026-11-28T05:00:00Z:50',
      '2026-11-28T06:00:00Z:60',
    ]);

    const customMerged = mergeSortedTimeSeries(right, left, (a, b) => ({
      timeIso: a.timeIso,
      val: a.val + b.val,
    }));
    expect(customMerged.find((r) => r.timeIso === '2026-11-28T03:00:00Z')?.val).toBe(129);
    expect(mergeSortedTimeSeries(left, [])).toEqual(left);
    expect(mergeSortedTimeSeries([], right)).toEqual(right);
  });
});

describe('Result Discriminated Union & Shared Zod Schemas', () => {
  it('supports ok, err, isOk, and isErr type guards', () => {
    const success = ok(21);
    expect(isOk(success)).toBe(true);
    expect(isErr(success)).toBe(false);
    if (isOk(success)) expect(success.value).toBe(21);

    const failure = err('boom');
    expect(isOk(failure)).toBe(false);
    expect(isErr(failure)).toBe(true);
    if (isErr(failure)) expect(failure.error).toBe('boom');
  });

  it('validates API query, household profile, and personalized plan Zod schemas', () => {
    expect(
      CoordinateQuerySchema.safeParse({ lat: '28.61', lon: '77.2', refresh: '1' })
        .success,
    ).toBe(true);
    expect(CoordinateQuerySchema.safeParse({ lat: '95', lon: '77.2' }).success).toBe(
      false,
    );
    expect(LocationSearchQuerySchema.safeParse({ q: 'Jaipur' }).success).toBe(true);
    expect(
      HouseholdProfileSchema.safeParse({
        sensitivityGroups: ['children'],
        commuteMode: 'metro-rail',
        commuteDistanceKm: 12,
        preferredOutdoorWindow: 'early-morning',
        cookingFuel: 'lpg',
        hasPurifier: true,
        language: 'hi',
      }).success,
    ).toBe(true);
    const card = (id: string) => ({
      id,
      actionTitle: 'Shift run',
      whyThis: 'Lower PM2.5',
      whyNow: 'Afternoon dispersion',
      whatIsImpact: '20% lower exposure',
      evidenceBasis: 'Open-Meteo CAMS forecast',
      householdFit: 'General adult',
      assumptions: 'Hourly forecast model',
      confidenceLevel: 'Moderate' as const,
      limitations: 'Modelled estimate',
      priority: 'High' as const,
    });
    const slot = (timeWindow: string) => ({
      timeWindow,
      activity: 'Errands',
      guidance: 'Short trip',
      exposureNote: 'AQI 120',
      indoorOutdoor: 'Outdoor' as const,
    });
    expect(
      PersonalizedPlanSchema.safeParse({
        headline: 'Plan headline',
        language: 'en',
        cautionNotice: 'Informational only',
        whyThisWhyNowCards: [card('c1'), card('c2')],
        scheduleSlots: [slot('08:00–10:00'), slot('14:00–16:00'), slot('19:00–21:00')],
        indoorPriorityTip: 'Close windows',
        commutePriorityTip: 'Use metro',
      }).success,
    ).toBe(true);
  });
});
