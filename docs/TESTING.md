# Testing, Validation & Maintainability Strategy

VayuSaathi AI uses a multi-layered testing pyramid across all three workspaces (`@vayu/shared`, `@vayu/backend`, `@vayu/frontend`) with zero real network calls or API keys in tests, full dependency injection via `createApp(deps)` and in-memory fakes, `fast-check` property-based proofs, `supertest` HTTP integration tests, React Testing Library + `jest-axe` accessibility audits, shared Zod contract verification, and Playwright + `@axe-core/playwright` end-to-end tests.

## Automated Test Suites Summary (14 Vitest Suites, 70 Tests + Playwright E2E)

| Workspace        | Suite File                                                 |  Tests  | Scope Verified                                                                                                                                                                                                                             |
| :--------------- | :--------------------------------------------------------- | :-----: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@vayu/shared`   | `shared/tests/unit/cpcb.test.ts`                           |    5    | All 6 CPCB NAQI pollutants across exact boundaries, Severe slope & 500 ceiling disclosure, `official-cpcb-measured` vs `indicative-modelled-estimate`, stale filtering, `16/24h` & `6/8h` coverage rules                                   |
| `@vayu/shared`   | `shared/tests/unit/algorithms.test.ts`                     |   10    | `PrefixTrie`, `selectTopK` bounded heap, `mergeSortedHourlySeries`, `MonotonicMaxDeque`, `Result<T, E>` helpers, `atIndex`                                                                                                                 |
| `@vayu/shared`   | `shared/tests/unit/activityAndModels.test.ts`              |    5    | Timestamp-validated two-pointer activity windows, missing/duplicate/non-hourly/O₃ conflicts, CADR sizing & indoor scenarios, commute CO₂/PM2.5, What-If simulator, stagnation risk                                                         |
| `@vayu/shared`   | `shared/tests/property/algorithms.property.test.ts`        |    6    | `fast-check` property-based equivalence proofs (binary search vs linear scan, prefix-sum vs naive rolling average, two-pointer windows vs naive scan, `selectTopK` vs full sort, `PrefixTrie` vs filter, CPCB monotonicity)                |
| `@vayu/backend`  | `backend/tests/unit/dataStructures.test.ts`                |    5    | `LruTtlCache` O(1) LRU/TTL/expiry/capacity, `InFlightCoalescer` stampede dedup & rejection cleanup, `SlidingWindowRateLimiter` head-indexed deque/compaction/eviction, SHA-256 `cacheKey` & `firstMapEntry`                                |
| `@vayu/backend`  | `backend/tests/unit/servicesAndConfig.test.ts`             |    6    | Zod `env.ts` validation, `trustProxy.ts`, structured JSON logger redaction, Open-Meteo/OpenAQ providers, 6h staleness exclusion, routine prompt/fallback builders                                                                          |
| `@vayu/backend`  | `backend/tests/unit/edgeBranches.test.ts`                  |    4    | Edge branches across `fetchWithTimeout`, `airQualityService`, `geminiRoutineService`, and error sanitizers                                                                                                                                 |
| `@vayu/backend`  | `backend/tests/integration/api.integration.test.ts`        |    6    | `supertest` full HTTP flows via `createApp(deps)`: `/api/health`, `/api/locations/search`, `/api/air-quality`, `/api/routine/generate`, Helmet headers, exact-origin CORS, `429` rate limits, `413` body cap, strict Zod `400`, safe `502` |
| `@vayu/frontend` | `frontend/tests/unit/servicesAndUtils.test.ts`             |    4    | Zod-validated `apiClient` + `AbortSignal`, versioned `localStorage` envelopes & corruption/quota fallback, `aqiStyles`, `formParsers`                                                                                                      |
| `@vayu/frontend` | `frontend/tests/unit/hooks.test.tsx`                       |    5    | `useDebouncedValue`, `useAirQualitySnapshot`, `useDailyRoutine`, `useLocationSearch` (`PrefixTrie` offline fallback), `useAirAnalytics`, `useExposureComparison`, `useSimulatorState`, `useAccessibleDialog`                               |
| `@vayu/frontend` | `frontend/tests/components/AppShellAndModal.test.tsx`      |    3    | Full `App` boot, Location modal `PrefixTrie` search, mobile drawer, `ErrorBoundary` crash recovery, `CopyButton`, `StatusBanner`, context guard errors                                                                                     |
| `@vayu/frontend` | `frontend/tests/components/FeaturesAndA11y.test.tsx`       |    5    | Interactive journeys + `jest-axe` **0-violation** WCAG audits across all 6 views (`Dashboard`, `DailyPlanner`, `IndoorAir`, `Commute`, `WhatIfSimulator`, `CommunityHub`)                                                                  |
| `@vayu/frontend` | `frontend/tests/components/EdgeStatesAndCoverage.test.tsx` |    5    | Degraded null/stale snapshots, error retries, SVG bar interaction, reverse What-If shifts, Gemini structured vs fallback states, dialog `cancel`/`Escape`                                                                                  |
| `@vayu/frontend` | `frontend/tests/contract/schemas.contract.test.ts`         |    1    | Shared `@vayu/shared` Zod contract alignment for `AirQualitySnapshotSchema`, `LocationSearchResponseSchema`, and `RoutineGenerationResponseSchema`                                                                                         |
| `@vayu/frontend` | `frontend/tests/e2e/app.spec.ts`                           | 2 (E2E) | Playwright + `@axe-core/playwright` WCAG 2.2 AA audit across all 6 tabs, keyboard city search, and 320px mobile zero-overflow check                                                                                                        |

## Enforced & Measured V8 Coverage (`npm run test:coverage`)

Coverage thresholds are strictly enforced in each workspace's `vitest.config.ts` (builds fail if any metric drops below threshold):

| Workspace / Scope                          | Threshold | Statements  |  Branches   |  Functions  |    Lines    |
| :----------------------------------------- | :-------: | :---------: | :---------: | :---------: | :---------: |
| **`@vayu/shared` (All 26 files)**          |  >= 95%   | **100.00%** | **100.00%** | **100.00%** | **100.00%** |
| `@vayu/shared` (`src/compute/**`)          | **100%**  | **100.00%** | **100.00%** | **100.00%** | **100.00%** |
| **`@vayu/backend` (All files)**            |  >= 90%   | **98.73%**  | **90.82%**  | **98.64%**  | **99.19%**  |
| `@vayu/backend` (`src/data-structures/**`) | **100%**  | **100.00%** | **100.00%** | **100.00%** | **100.00%** |
| **`@vayu/frontend` (All files)**           |  >= 90%   | **98.13%**  | **90.86%**  | **98.51%**  | **99.49%**  |

## Verification Commands

```bash
npm run typecheck         # Strict TypeScript check across all 3 workspaces + root
npm run lint              # Oxlint --deny-warnings (205 rules, 0 warnings/errors)
npm run format:check      # Prettier uniform formatting verification
npm run test:run          # Run all 70 deterministic Vitest unit/property/integration/component tests
npm run test:coverage     # Run all 70 tests with enforced V8 coverage thresholds
npm run bench             # Run Vitest 5 DSA micro-benchmarks (shared + backend)
npm run build             # Build frontend/dist (Vite 8) + verify Vercel api/index.ts bundle
npm run check             # Full CI gate: typecheck + lint + format:check + test:coverage + build
```
