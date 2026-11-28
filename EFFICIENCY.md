# Efficiency & Performance Architecture

VayuSaathi AI is engineered for fast interactive responsiveness, minimal upstream API usage, bounded server memory, and clean production bundling.

## Backend Caching & Upstream Concurrency

- **SHA-256 Bounded LRU+TTL Cache (`server/cache/lruTtlCache.ts`)**:
  - Canonical key serialization hashed with SHA-256 (avoiding raw user-note storage in cache keys).
  - Hard 100-entry capacity (`DEFAULT_MAX_CACHE_ENTRIES = 100`) per cache instance with O(1) Map recency refresh and LRU eviction.
  - Separate TTL tiers:
    - Air-quality snapshots: **10 minutes** (bypassable via `refresh=1`).
    - Geocoding searches: **60 minutes**.
    - Validated Gemini routines (`POST /api/routine/generate`): **15 minutes**, keyed on city coordinates, AQI/dominant pollutant/best window summary, full household profile, language, and sanitized custom context.
- **Parallel Upstream Fetching (`server/services/airQualityService.ts`)**:
  - Open-Meteo Air Quality, Open-Meteo Weather, and optional OpenAQ v3 station lookups execute concurrently via `Promise.all` with explicit `AbortController` timeouts (7s Open-Meteo, 6s OpenAQ, 15s Gemini).
- **Bounded Rate-Limiter Memory (`server/middleware/rateLimit.ts`)**:
  - Caps tracked client IP buckets at `2,000` (`DEFAULT_MAX_RATE_LIMIT_BUCKETS`), pruning expired entries and evicting oldest buckets under traffic spikes to prevent unbounded memory growth.

## Frontend Rendering & Request Cancellation

- **Cancellation & Race Protection**:
  - `src/context/AppContext.tsx` uses a unified `executeAirQualityFetch` pipeline with `AbortController` cancellation and a monotonic request sequence counter so superseded city switches never overwrite fresher snapshots.
  - `src/hooks/useDailyRoutine.ts` aborts pending `POST /api/routine/generate` requests on city switch or re-submission and clears stale plans immediately.
  - `src/components/Navigation/LocationSelectorModal.tsx` debounces geocoding searches (`250ms`) and aborts superseded requests.
- **Memoization & Lightweight Visualization**:
  - Pure analytics hooks (`useAirAnalytics`, `useCommuteComparison`, `useWhatIfComparison`, `useIndoorExposureModel`) memoize deterministic calculations with exhaustive dependency arrays.
  - Pure presentation components (`SidebarNav`, `MobileNavDrawer`, `TopBar`, `PollutantTable`, `StagnationCard`, `ForecastChartSvg`, `SectionCard`, `StatusBanner`, `CopyButton`) use `React.memo`.
  - Zero heavy charting or animation libraries — the 24-hour forecast uses a lightweight custom SVG (`ForecastChartSvg.tsx`) with zero external runtime overhead.

## Production Build & Bundle Footprint

Measured via Vite 8 (`npm run build`) with Rolldown vendor code-splitting (`vite.config.ts`):

- `dist/index.html`: **1.78 kB** (gzip: 0.81 kB)
- `dist/assets/index-*.css`: **32.89 kB** (gzip: 6.99 kB)
- `dist/assets/index-*.js` (Application code): **166.26 kB** (gzip: **36.55 kB**)
- `dist/assets/vendor-zod-*.js`: **84.01 kB** (gzip: 23.94 kB)
- `dist/assets/vendor-icons-*.js`: **4.72 kB** (gzip: 2.11 kB)
- `dist/assets/vendor-react-*.js`: **425.33 kB** (gzip: 129.37 kB)
- Total build time: **~618ms** with **0 warnings**.
