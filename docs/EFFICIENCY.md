# Efficiency & Performance Architecture

VayuSaathi AI combines asymptotically optimal algorithms ([docs/ALGORITHMS.md](ALGORITHMS.md)), bounded-memory O(1) backend caching & request coalescing, split React contexts, and Vite 8 / Rolldown code-splitting for minimal latency and bundle footprint.

## Backend Caching, Coalescing & Rate-Limit Efficiency

- **O(1) Bounded LRU+TTL Cache (`backend/src/data-structures/LruTtlCache.ts`)**:
  - SHA-256 canonical cache keys (`cacheKey.ts`) prevent raw user notes from appearing in keys.
  - Hard capacity bounds (`maxEntries = 100` default) with O(1) Map insertion-order recency refresh and O(1) LRU eviction (**15.3x faster** than O(n) scan eviction at `n = 100,000`).
  - Dedicated TTL tiers: **10 min** air-quality snapshots (bypassable via `refresh=1`), **60 min** geocoding results, **15 min** validated Gemini routine plans.
- **O(1) In-Flight Request Coalescing (`backend/src/data-structures/InFlightCoalescer.ts`)**:
  - Deduplicates concurrent identical cache-miss requests so simultaneous callers share a single upstream Open-Meteo / OpenAQ / Gemini promise, eliminating thundering-herd stampedes.
- **Amortized O(1) Sliding-Window Rate Limiter (`backend/src/data-structures/SlidingWindowRateLimiter.ts`)**:
  - Head-indexed deque with periodic compaction (**2.7x faster** than per-request `Array.filter` at `n = 100,000`) and bounded `maxKeys = 2,000` LRU eviction.
- **Parallel Upstream Fetching (`backend/src/services/airQualityService.ts`)**:
  - Open-Meteo Air Quality, Open-Meteo Weather, and optional OpenAQ v3 queries execute concurrently via `Promise.all` with strict `AbortController` timeouts.

## Frontend Rendering & Request Cancellation

- **Split React Contexts (`frontend/src/context/`)**:
  - Separating `AppStateContext` from `AppActionsContext` + focused selector hooks (`selectors.ts`) prevents action-only consumers from re-rendering on data updates.
- **Instant O(m) Offline-Resilient City Autocomplete**:
  - `PrefixTrie` indexes `PRESET_LOCATIONS` for **0.004 ms** prefix lookup (`24.1x` faster than linear scan at `N = 10,000`), paired with `250ms` debouncing (`useDebouncedValue`) and `AbortController` cancellation (`useLocationSearch`).
- **Race-Safe Snapshot & Routine Fetching**:
  - `useAirQualitySnapshot` and `useDailyRoutine` cancel superseded HTTP requests with `AbortController` and clear stale routines immediately on city switch.
- **Lightweight SVG Charting & Memoization**:
  - Zero heavy charting libraries (`ForecastChartSvg.tsx` is a pure custom SVG), `React.memo` on presentation components, and lazy route-level feature chunks (`AppRouter.tsx`).

## Production Build & Bundle Footprint (`npm run build`)

Measured via **Vite 8.4.0** (Rolldown) + **esbuild** serverless verification (`npm run build`):

- `frontend/dist/index.html`: **2.02 kB** (gzip: **0.87 kB**)
- `frontend/dist/assets/index-*.css`: **33.17 kB** (gzip: **7.11 kB**)
- `frontend/dist/assets/index-*.js` (App shell): **27.97 kB** (gzip: **7.78 kB**)
- `frontend/dist/assets/AppContext-*.js`: **41.32 kB** (gzip: **14.42 kB**)
- Feature chunks (code-split):
  - `dashboard-*.js`: **37.05 kB** (gzip: 7.21 kB)
  - `routine-*.js`: **24.03 kB** (gzip: 5.41 kB)
  - `indoor-air-*.js`: **18.53 kB** (gzip: 3.68 kB)
  - `what-if-*.js`: **14.65 kB** (gzip: 3.13 kB)
  - `community-*.js`: **12.74 kB** (gzip: 3.42 kB)
  - `commute-*.js`: **8.58 kB** (gzip: 2.43 kB)
- Vendor chunks:
  - `vendor-icons-*.js`: **25.85 kB** (gzip: 9.70 kB)
  - `vendor-zod-*.js`: **85.57 kB** (gzip: 24.34 kB)
  - `vendor-react-*.js`: **404.37 kB** (gzip: 123.01 kB)
- Frontend build time: **933ms** with **0 warnings**.
- Vercel serverless bundle check (`api/index.ts` via esbuild): **137.3 kB** in **29ms**.
