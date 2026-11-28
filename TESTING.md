# Testing & Verification Strategy

VayuSaathi AI uses a 7-suite Vitest test architecture with real V8 code coverage (`npm run test:coverage`) plus live headless Chromium end-to-end verification (`playwright-cli`).

## Automated Test Suites (7 Files, 57 Tests)

| Test Suite | Tests | Scope Verified |
| :--- | :---: | :--- |
| `src/test/aqi.test.ts` | 16 | All 6 CPCB NAQI pollutants across every exact breakpoint boundary (`0`–`400`), Severe slope continuation & 500 ceiling disclosure, negative/NaN/Infinity rejection, exact `24h`/`8h` averaging-period enforcement, minimum coverage (`16/24h`, `6/8h`), forecast timestamp gaps/duplicates/non-hourly intervals/pollutant conflicts, indoor CADR clamping & scenarios, commute emissions, What-If reverse shifts, and meteorological stagnation. |
| `src/test/api.test.ts` | 17 | SHA-256 LRU+TTL cache, exact-origin validation & wildcard rejection, `resolveTrustProxySetting()`, bounded rate-limiter eviction, Helmet headers, `/api/locations/search`, `/api/air-quality`, `/api/routine/generate`, strict extra-field & `413` payload limits, CORS `OPTIONS` & blocked `X-Forwarded-Host` spoofing, blocked `X-Forwarded-For` spoofing, safe `502` handling, OpenAQ 6h staleness & snapshot assembly, parallel Open-Meteo fetch caching, and Gemini timeout/429/503/401/malformed JSON/schema/cache invalidation. |
| `src/test/storage.test.ts` | 7 | Versioned `v2` envelope persistence, legacy `v1` migration, corrupted JSON recovery, invalid schema fallback, future-version reset, quota/security exception resilience, and pledge sanitation. |
| `src/test/routing.test.ts` | 5 | `useAirAnalytics` (including stale PM2.5 exclusion), `useCommuteComparison`, `useWhatIfComparison`, `useIndoorExposureModel`, `useDailyRoutine` city-switch abort/reset, `AppContext` state & error handling, and `apiClient` runtime Zod validation & request cancellation. |
| `src/test/dom.test.tsx` | 6 | End-to-end JSDOM user journeys across all 6 modules: Dashboard hour selection, Indoor Air presets, Commute filtering & What-If handoff, quick scenarios, Daily Planner submission & explainability cards (`Why This`, `Why Now`, `Household Fit`, `Confidence`, freshness), stale-data warnings, insufficient-data states, API error alerts, Community Hub pledge validation, and `ErrorBoundary` crash recovery. |
| `src/test/a11y.test.tsx` | 4 | Real native `<dialog>` `showModal()`/`close()` lifecycle for `LocationSelectorModal` and `MobileNavDrawer`, initial focus placement, `Tab`/`Shift+Tab` focus containment, Escape & backdrop dismissal, focus restoration to trigger, single `<h1>` & semantic landmarks across all 6 views, and accessible form validation alerts. |
| `src/test/rendering.test.tsx` | 2 | Semantic landmarks, skip link, ARIA live region, SVG chart alternatives, `StagnationCard`, accessible labels across all 6 modules, and zero fabricated numbers when PM2.5 is missing. |

## Measured V8 Code Coverage (`npm run test:coverage`)

| Scope | Statements | Branches | Functions | Lines |
| :--- | :---: | :---: | :---: | :---: |
| **All Tracked Files** | **85.14%** | **73.67%** | **80.96%** | **87.00%** |
| `src/lib/compute/*` (Pure Domain Engine) | **96.42%** | **88.15%** | **100.00%** | **96.52%** |
| `server/middleware/*` (Security Controls) | **92.37%** | **84.26%** | **100.00%** | **92.79%** |
| `server/cache/lruTtlCache.ts` | **90.90%** | **84.21%** | **91.66%** | **92.06%** |
| `server/services/airQualityService.ts` | **100.00%** | **93.33%** | **100.00%** | **100.00%** |
| `server/services/airQuality/snapshotBuilder.ts` | **95.16%** | **75.75%** | **100.00%** | **98.27%** |
| `server/services/routine/*` | **89.18%** | **73.71%** | **100.00%** | **88.73%** |
| `src/services/*` (`apiClient`, `storage`) | **90.83%** | **85.18%** | **88.23%** | **96.19%** |
| `src/hooks/*` | **85.29%** | **66.66%** | **93.10%** | **89.76%** |
| `src/components/shared/ErrorBoundary.tsx` | **100.00%** | **100.00%** | **100.00%** | **100.00%** |

## Running Verification Locally

```bash
npm run typecheck      # Strict TypeScript check
npm run lint           # Oxlint --deny-warnings
npm run test:run       # Run all 57 tests
npm run test:coverage  # Run tests with V8 coverage report
npm run build          # Verify Vite 8 production build
```
