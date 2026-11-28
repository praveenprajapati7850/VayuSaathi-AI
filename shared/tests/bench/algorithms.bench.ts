import { describe, test } from 'vitest';
import {
  buildContiguousActivityWindows,
  computeRollingAverages,
  findBreakpointSegmentBinarySearch,
  POLLUTANT_SPECS,
  PrefixTrie,
  selectTopK,
  TIME_CONSTANTS,
  type CpcbBreakpointSegment,
  type ParsedForecastPoint,
} from '../../src';

function linearBreakpointScan(
  segments: readonly CpcbBreakpointSegment[],
  concentration: number,
): CpcbBreakpointSegment | null {
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg === undefined) continue;
    const lowerOk = i === 0 ? concentration >= seg.cLow : concentration > seg.cLow;
    if (lowerOk && concentration <= seg.cHigh) return seg;
  }
  return null;
}

function naiveRollingAverage(values: readonly number[]): (number | null)[] {
  const out: (number | null)[] = [];
  for (let end = 0; end < values.length; end++) {
    const start = Math.max(0, end - 23);
    let sum = 0;
    let cnt = 0;
    for (let i = start; i <= end; i++) {
      const v = values[i];
      if (v !== undefined) {
        sum += v;
        cnt += 1;
      }
    }
    out.push(cnt >= 16 ? Math.round((sum / cnt) * 10) / 10 : null);
  }
  return out;
}

function naiveContiguousWindows(
  points: readonly ParsedForecastPoint[],
  w: number,
  stepMs: number,
): { startLabel: string; avgAqi: number; peakAqi: number }[] {
  const out: { startLabel: string; avgAqi: number; peakAqi: number }[] = [];
  for (let i = 0; i <= points.length - w; i++) {
    let ok = true;
    let sumAqi = 0;
    let peakAqi = 0;
    const first = points[i];
    if (first === undefined) continue;
    for (let j = 0; j < w; j++) {
      const curr = points[i + j];
      if (curr === undefined || curr.aqi === null) {
        ok = false;
        break;
      }
      if (j > 0) {
        const prev = points[i + j - 1];
        if (prev === undefined || Math.abs(curr.ms - prev.ms - stepMs) > 60_000) {
          ok = false;
          break;
        }
      }
      sumAqi += curr.aqi;
      if (curr.aqi > peakAqi) peakAqi = curr.aqi;
    }
    if (ok) {
      out.push({
        startLabel: first.point.hourLabel,
        avgAqi: Math.round(sumAqi / w),
        peakAqi,
      });
    }
  }
  return out;
}

function makeSeries(n: number): number[] {
  return Array.from({ length: n }, (_, i) => (i * 37) % 320);
}

function makeForecastPoints(n: number): ParsedForecastPoint[] {
  const baseMs = Date.parse('2026-11-28T00:00:00Z');
  return Array.from({ length: n }, (_, i) => {
    const ms = baseMs + i * TIME_CONSTANTS.MS_PER_HOUR;
    const aqi = 40 + ((i * 29) % 300);
    return {
      ms,
      aqi,
      dominant: 'pm25',
      point: {
        timeIso: new Date(ms).toISOString(),
        hourLabel: '00:00',
        pm25: aqi * 0.5,
        pm10: null,
        no2: null,
        o3: null,
        so2: null,
        coUgM3: null,
        estimatedAqi: aqi,
        dominantPollutant: 'pm25',
        category: 'Moderate',
        temperatureC: null,
        windSpeedKmh: null,
        humidityPct: null,
      },
    };
  });
}

function makeCities(n: number): { id: string; name: string }[] {
  const prefixes = ['del', 'mum', 'ben', 'kol', 'che', 'hyd', 'pun', 'jai', 'luc', 'ahm'];
  return Array.from({ length: n }, (_, i) => ({
    id: `city-${i}`,
    name: `${prefixes[i % prefixes.length] ?? 'del'}city${i}`,
  }));
}

const pm25Segments = POLLUTANT_SPECS.pm25.boundedSegments;
const series1k = makeSeries(1_000);
const series10k = makeSeries(10_000);
const series100k = makeSeries(100_000);
const pts1k = makeForecastPoints(1_000);
const pts10k = makeForecastPoints(10_000);
const pts100k = makeForecastPoints(100_000);
const cities10k = makeCities(10_000);
const trie10k = new PrefixTrie<{ id: string; name: string }>();
for (const c of cities10k) trie10k.insert([c.name], c);

describe('Shared DSA Micro-Benchmarks (Vitest 5)', () => {
  test('CPCB Breakpoint Lookup: Binary Search O(log k) vs Linear Scan O(k) [n=100,000]', async ({
    bench,
  }) => {
    await bench.compare(
      bench('binary search O(log k) [n=100,000]', () => {
        for (let i = 0; i < series100k.length; i++) {
          findBreakpointSegmentBinarySearch(pm25Segments, series100k[i] ?? 0);
        }
      }),
      bench('linear scan O(k) [n=100,000]', () => {
        for (let i = 0; i < series100k.length; i++) {
          linearBreakpointScan(pm25Segments, series100k[i] ?? 0);
        }
      }),
    );
  });

  test('24h Rolling Average: Prefix Sum O(n) vs Naive Slice O(n*w) [n=1k, 10k, 100k]', async ({
    bench,
  }) => {
    await bench.compare(
      bench('prefix-sum O(n) [n=1,000]', () => {
        computeRollingAverages('pm25', series1k);
      }),
      bench('naive O(n*w) [n=1,000]', () => {
        naiveRollingAverage(series1k);
      }),
    );
    await bench.compare(
      bench('prefix-sum O(n) [n=10,000]', () => {
        computeRollingAverages('pm25', series10k);
      }),
      bench('naive O(n*w) [n=10,000]', () => {
        naiveRollingAverage(series10k);
      }),
    );
    await bench.compare(
      bench('prefix-sum O(n) [n=100,000]', () => {
        computeRollingAverages('pm25', series100k);
      }),
      bench('naive O(n*w) [n=100,000]', () => {
        naiveRollingAverage(series100k);
      }),
    );
  });

  test('Contiguous Activity Windows: Two-Pointer O(n) vs Naive O(n*w) [n=1k, 10k, 100k]', async ({
    bench,
  }) => {
    await bench.compare(
      bench('two-pointer O(n) [n=1,000]', () => {
        buildContiguousActivityWindows(pts1k, 6, TIME_CONSTANTS.MS_PER_HOUR, 150);
      }),
      bench('naive O(n*w) [n=1,000]', () => {
        naiveContiguousWindows(pts1k, 6, TIME_CONSTANTS.MS_PER_HOUR);
      }),
    );
    await bench.compare(
      bench('two-pointer O(n) [n=10,000]', () => {
        buildContiguousActivityWindows(pts10k, 6, TIME_CONSTANTS.MS_PER_HOUR, 150);
      }),
      bench('naive O(n*w) [n=10,000]', () => {
        naiveContiguousWindows(pts10k, 6, TIME_CONSTANTS.MS_PER_HOUR);
      }),
    );
    await bench.compare(
      bench('two-pointer O(n) [n=100,000]', () => {
        buildContiguousActivityWindows(pts100k, 6, TIME_CONSTANTS.MS_PER_HOUR, 150);
      }),
      bench('naive O(n*w) [n=100,000]', () => {
        naiveContiguousWindows(pts100k, 6, TIME_CONSTANTS.MS_PER_HOUR);
      }),
    );
  });

  test('Top-K Selection: Bounded Heap O(n log k) vs Full Sort O(n log n) [n=100,000, k=10]', async ({
    bench,
  }) => {
    await bench.compare(
      bench('selectTopK O(n log k) [n=100,000, k=10]', () => {
        selectTopK(series100k, 10, (a, b) => a - b);
      }),
      bench('full Array.sort O(n log n) [n=100,000, k=10]', () => {
        [...series100k].sort((a, b) => a - b).slice(0, 10);
      }),
    );
  });

  test('City Autocomplete: PrefixTrie O(m + r) vs Linear Scan O(N * L) [N=10,000]', async ({
    bench,
  }) => {
    await bench.compare(
      bench('PrefixTrie O(m + r) [N=10,000]', () => {
        trie10k.searchPrefix('delc').slice(0, 12);
      }),
      bench('Linear Array.filter O(N * L) [N=10,000]', () => {
        cities10k.filter((c) => c.name.startsWith('delc')).slice(0, 12);
      }),
    );
  });
});
