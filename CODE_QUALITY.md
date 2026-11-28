# Code Quality Engineering Report

VayuSaathi AI enforces strict modularity, type safety, static analysis, runtime validation, and clean dependency hygiene across both client and server codebases.

## Modular Architecture

- **Pure Computation Layer (`src/lib/compute/*` re-exported via `src/lib/aqiCompute.ts`)**:
  - `cpcb.ts` — Indian CPCB NAQI breakpoints (all 6 pollutants), exact averaging-period enforcement (`24h` vs `8h`), minimum coverage rules (`16/24h`, `6/8h`), Severe open-ended slope continuation with explicit 500 ceiling disclosure.
  - `activityWindows.ts` — Timestamp-validated contiguous forecast window analysis calibrated to household sensitivity thresholds.
  - `indoorCadr.ts` & `indoorScenario.ts` — Clamped room-volume CADR sizing and transparent mass-balance indoor PM2.5 scenario modeling.
  - `commuteEmissions.ts`, `particulateExposure.ts`, `impactComparison.ts` — Documented transport CO₂ factors, inhalation dose estimates, and What-If modal shift deltas.
  - `stagnation.ts` — Meteorological dispersion/inversion indicator when reliable wind, humidity, and temperature inputs are available.
  - Zero React, DOM, or network dependencies in `src/lib/compute/`.
- **Focused Backend Services (`server/services/`)**:
  - `airQuality/providers.ts` — Upstream Open-Meteo & OpenAQ fetchers, timeouts, and Zod schemas.
  - `airQuality/snapshotBuilder.ts` — Pure snapshot assembly with explicit provenance and 6-hour staleness exclusion.
  - `airQualityService.ts` — Lean cache-backed orchestrator.
  - `routine/promptBuilder.ts` — Language map, grounded facts builder, data-freshness formatter, system instructions, and Gemini response schema.
  - `routine/fallbackBuilder.ts` — Sanitized error mapping and deterministic forecast-grounded fallback plan builder.
  - `geminiRoutineService.ts` — Lean cache-backed orchestrator with timeout abort and schema verification.
- **Thin Frontend Shell & Resilient State**:
  - `src/App.tsx` composes navigation and feature modules wrapped in `src/components/shared/ErrorBoundary.tsx` (keyed by active tab and location so section switches reset cleanly).
  - `src/context/AppContext.tsx` uses a single unified `executeAirQualityFetch` pipeline with `AbortController` cancellation and monotonic request-sequence protection.
  - `src/services/storage.ts` validates all browser `localStorage` data (`location`, `profile`, `pledges`) with versioned Zod schemas (`STORAGE_SCHEMA_VERSION = 2`), legacy v1 migration, and safe fallbacks for corrupted payloads or `QuotaExceededError`/`SecurityError`.
  - `src/hooks/useAccessibleDialog.ts` centralizes native `<dialog>` `showModal()`/`close()` lifecycle, focus trapping, and focus restoration.

## Static Analysis & Dependency Hygiene

- **TypeScript**: `tsc --noEmit` passes with **0 errors** in strict mode (`noUnusedLocals`, `noUnusedParameters`, `strict: true`).
- **Linter**: `oxlint --deny-warnings -c .oxlintrc.json src server server.ts vite.config.ts vitest.config.ts` passes with **0 warnings and 0 errors** across 61 files (183 rules including `react`, `react-hooks`, `jsx-a11y`, `typescript`, `unicorn`).
- **Dependency Hygiene**: Unused legacy packages (`motion`, `eslint`, `@babel/*`, `autoprefixer`, `globals`, `typescript-eslint`) were removed from `package.json`. `bun audit` reports **0 known vulnerabilities** across 345 checked packages.
- **Production Build**: `vite build` completes cleanly in ~618ms with **0 warnings**, using `import.meta.dirname` and Rolldown vendor chunk splitting (`vendor-react`, `vendor-zod`, `vendor-icons`, app chunk 166.26 kB / 36.55 kB gzip).
