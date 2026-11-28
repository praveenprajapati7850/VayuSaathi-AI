import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  buildContiguousActivityWindows,
  computeRollingAverages,
  computeSlidingWindowMax,
  computeSlidingWindowMin,
  findBreakpointSegmentBinarySearch,
  mergeSortedTimeSeries,
  POLLUTANT_SPECS,
  PrefixTrie,
  selectTopK,
  TIME_CONSTANTS,
  type CpcbBreakpointSegment,
  type ParsedForecastPoint,
  type PollutantKey,
} from '../../src';

function linearBreakpointOracle(
  segments: readonly CpcbBreakpointSegment[],
  concentration: number,
): CpcbBreakpointSegment | null {
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg === undefined) continue;
    const lowerOk = i === 0 ? concentration >= seg.cLow : concentration > seg.cLow;
    if (lowerOk && concentration <= seg.cHigh) {
      return seg;
    }
  }
  return null;
}

function naiveRollingAverageOracle(
  key: PollutantKey,
  values: readonly (number | null)[],
): (number | null)[] {
  const spec = POLLUTANT_SPECS[key];
  const precision = key === 'co' ? 100 : 10;
  return values.map((_, end) => {
    const start = Math.max(0, end - spec.expectedHourlyReadings + 1);
    let sum = 0;
    let valid = 0;
    for (let i = start; i <= end; i++) {
      const v = values[i];
      if (v !== null && v !== undefined && Number.isFinite(v) && v >= 0) {
        sum += v;
        valid += 1;
      }
    }
    return valid >= spec.minimumHourlyReadings
      ? Math.round((sum / valid) * precision) / precision
      : null;
  });
}

function naiveSlidingExtrema(
  values: readonly number[],
  windowSize: number,
  mode: 'max' | 'min',
): number[] {
  if (windowSize < 1 || values.length < windowSize) return [];
  const out: number[] = [];
  for (let i = 0; i <= values.length - windowSize; i++) {
    const slice = values.slice(i, i + windowSize);
    out.push(mode === 'max' ? Math.max(...slice) : Math.min(...slice));
  }
  return out;
}

describe('Property-Based Equivalence Proofs (fast-check)', () => {
  it('proves O(log k) CPCB binary search === O(k) linear breakpoint scan for all pollutants', () => {
    const pollutantArb = fc.constantFrom<PollutantKey>(
      'pm25',
      'pm10',
      'no2',
      'so2',
      'co',
      'o3',
    );
    fc.assert(
      fc.property(
        pollutantArb,
        fc.double({ min: 0, max: 2000, noNaN: true, noDefaultInfinity: true }),
        (key, concentration) => {
          const segments = POLLUTANT_SPECS[key].boundedSegments;
          expect(findBreakpointSegmentBinarySearch(segments, concentration)).toEqual(
            linearBreakpointOracle(segments, concentration),
          );
        },
      ),
      { numRuns: 300 },
    );
  });

  it('proves O(n) prefix-sum rolling averages === naive O(n·w) slice averaging', () => {
    const pollutantArb = fc.constantFrom<PollutantKey>('pm25', 'co');
    const seriesArb = fc.array(
      fc.option(fc.integer({ min: 0, max: 500 }), { nil: null }),
      { minLength: 0, maxLength: 60 },
    );

    fc.assert(
      fc.property(pollutantArb, seriesArb, (key, series) => {
        const fast = computeRollingAverages(key, series).map((r) => r.average);
        const naive = naiveRollingAverageOracle(key, series);
        expect(fast).toEqual(naive);
      }),
      { numRuns: 150 },
    );
  });

  it('proves O(n) monotonic deque max/min === naive O(n·w) window scans', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: -500, max: 500 }), { minLength: 0, maxLength: 60 }),
        fc.integer({ min: 1, max: 12 }),
        (values, w) => {
          expect(computeSlidingWindowMax(values, w)).toEqual(
            naiveSlidingExtrema(values, w, 'max'),
          );
          expect(computeSlidingWindowMin(values, w)).toEqual(
            naiveSlidingExtrema(values, w, 'min'),
          );
        },
      ),
      { numRuns: 200 },
    );
  });

  it('proves O(n log k) bounded-heap selectTopK === naive O(n log n) sort + slice', () => {
    const cmp = (a: number, b: number) => a - b;
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: -1000, max: 1000 }), { minLength: 0, maxLength: 80 }),
        fc.integer({ min: 0, max: 20 }),
        (arr, k) => {
          const expected = [...arr].sort(cmp).slice(0, k);
          expect(selectTopK(arr, k, cmp)).toEqual(expected);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('proves O(n + m) two-pointer mergeSortedTimeSeries === naive concat + dedupe + sort', () => {
    const mkSeries = fc
      .uniqueArray(fc.integer({ min: 0, max: 500 }), { maxLength: 40 })
      .map((nums) =>
        [...nums]
          .sort((a, b) => a - b)
          .map((n) => ({
            timeIso: new Date(
              Date.parse('2026-11-28T00:00:00Z') + n * 60_000,
            ).toISOString(),
            v: n,
          })),
      );

    fc.assert(
      fc.property(mkSeries, mkSeries, (left, right) => {
        const merged = mergeSortedTimeSeries(left, right);
        const dedup = new Map<string, { timeIso: string; v: number }>();
        for (const r of right) dedup.set(r.timeIso, r);
        for (const l of left) dedup.set(l.timeIso, l);
        const expected = [...dedup.values()].sort((a, b) =>
          a.timeIso.localeCompare(b.timeIso),
        );
        expect(merged).toEqual(expected);
      }),
      { numRuns: 150 },
    );
  });

  it('proves O(n) two-pointer buildContiguousActivityWindows === naive contiguous slicing', () => {
    const baseMs = Date.parse('2026-11-28T00:00:00Z');
    const stepMs = TIME_CONSTANTS.MS_PER_HOUR;

    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            aqi: fc.option(fc.integer({ min: 10, max: 450 }), { nil: null }),
            gapAfter: fc.boolean(),
          }),
          { minLength: 1, maxLength: 24 },
        ),
        fc.integer({ min: 1, max: 4 }),
        (specs, w) => {
          let cursorMs = baseMs;
          const points: ParsedForecastPoint[] = specs.map((spec, idx) => {
            const ms = cursorMs;
            cursorMs += spec.gapAfter ? stepMs * 2 : stepMs;
            const iso = new Date(ms).toISOString();
            return {
              ms,
              aqi: spec.aqi,
              dominant: spec.aqi !== null ? 'pm25' : null,
              point: {
                timeIso: iso,
                hourLabel: `${String(idx).padStart(2, '0')}:00`,
                pm25: spec.aqi,
                pm10: null,
                no2: null,
                o3: null,
                so2: null,
                coUgM3: null,
                estimatedAqi: spec.aqi,
                dominantPollutant: spec.aqi !== null ? 'pm25' : null,
                category: 'Moderate',
                temperatureC: null,
                windSpeedKmh: null,
                humidityPct: null,
              },
            };
          });

          const fast = buildContiguousActivityWindows(points, w, stepMs, 150).windows;

          // Naive O(n*w) oracle
          const naiveAvgAqis: number[] = [];
          for (let i = 0; i <= points.length - w; i++) {
            let valid = true;
            let sum = 0;
            for (let j = 0; j < w; j++) {
              const curr = points[i + j];
              if (curr === undefined || curr.aqi === null) {
                valid = false;
                break;
              }
              if (j > 0) {
                const prev = points[i + j - 1];
                if (
                  prev === undefined ||
                  Math.abs(curr.ms - prev.ms - stepMs) >
                    TIME_CONSTANTS.CONTIGUITY_TOLERANCE_MS
                ) {
                  valid = false;
                  break;
                }
              }
              sum += curr.aqi;
            }
            if (valid) naiveAvgAqis.push(Math.round(sum / w));
          }

          expect(fast.map((win) => win.avgAqi)).toEqual(naiveAvgAqis);
        },
      ),
      { numRuns: 150 },
    );
  });

  it('proves O(m) PrefixTrie lookup === naive linear prefix scan', () => {
    const cityWords = fc.array(fc.stringMatching(/^[a-zA-Z]{2,10}( [a-zA-Z]{2,8})?$/), {
      minLength: 1,
      maxLength: 30,
    });

    fc.assert(
      fc.property(cityWords, fc.stringMatching(/^[a-zA-Z]{1,4}$/), (names, prefix) => {
        const uniqueNames = [...new Set(names)];
        const trie = new PrefixTrie<string>();
        for (const name of uniqueNames) {
          trie.insert([name], name);
        }
        const trieMatches = new Set(trie.searchPrefix(prefix));
        const q = prefix.toLowerCase();
        const linearMatches = new Set(
          uniqueNames.filter((name) => {
            const lower = name.toLowerCase();
            return (
              lower.startsWith(q) || lower.split(/\s+/).some((tok) => tok.startsWith(q))
            );
          }),
        );
        expect(trieMatches).toEqual(linearMatches);
      }),
      { numRuns: 100 },
    );
  });
});
