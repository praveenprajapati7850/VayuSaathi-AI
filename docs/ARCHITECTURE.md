# System Architecture

VayuSaathi AI uses a modular TypeScript architecture separating pure scientific computations, React UI presentation, Express 5 defensive middleware, provider integrations, and grounded AI orchestration.

## Repository Layout

```text
server.ts                                   # Express 5 API gateway & Vite/static SPA host
server/
  cache/
    lruTtlCache.ts                          # SHA-256 keyed bounded LRU+TTL cache (100 entries default)
  middleware/
    cors.ts                                 # Strict exact-origin allowlist & OPTIONS preflight
    errorHandler.ts                         # Safe 400/413/500 JSON error mapper
    helmet.ts                               # CSP, HSTS, Permissions-Policy, X-Content-Type-Options
    rateLimit.ts                            # Trust-proxy-aware bounded sliding-window rate limiter
    validators.ts                           # .strict() Zod route schemas & prompt-injection sanitizer
  services/
    airQuality/
      providers.ts                          # Open-Meteo air/weather/geocoding & OpenAQ v3 fetchers
      snapshotBuilder.ts                    # Pure CPCB snapshot assembly & 6h staleness exclusion
    airQualityService.ts                    # Cache-backed air quality & geocoding orchestrator
    routine/
      promptBuilder.ts                      # 5-language labels, grounded facts, freshness, Gemini schema
      fallbackBuilder.ts                    # Error sanitizer & deterministic explainable fallback plan
    geminiRoutineService.ts                 # Cache-backed @google/genai orchestrator with abort timeout

src/
  App.tsx                                   # Thin AppShell composing landmarks, modals, and ErrorBoundary
  context/AppContext.tsx                    # Centralized state & unified AbortController fetch pipeline
  hooks/
    useAccessibleDialog.ts                  # Native <dialog> showModal()/close(), focus trap & restoration
    useAirAnalytics.ts                      # Memoized ambient PM2.5, activity windows, and stagnation
    useDailyRoutine.ts                      # Routine submission with city-switch abort/reset
    useExposureComparison.ts                # Memoized commute, What-If, and indoor exposure hooks
  lib/
    aqiCompute.ts                           # Public calculation facade
    compute/                                # Pure zero-DOM, zero-network scientific modules
      cpcb.ts                               # Indian CPCB NAQI sub-indices & averaging/coverage rules
      activityWindows.ts                    # Contiguous timestamp-validated forecast window finder
      indoorCadr.ts                         # Room-volume CADR & ACH sizing
      indoorScenario.ts                     # Steady-state indoor PM2.5 scenario modeling
      commuteEmissions.ts                   # Operational transport CO2 factors
      particulateExposure.ts                # Mode-weighted inhaled PM2.5 dose estimates
      impactComparison.ts                   # Annual What-If modal shift deltas
      stagnation.ts                         # Meteorological dispersion/inversion risk model
  services/
    apiClient.ts                            # Runtime Zod-validated browser API client
    storage.ts                              # Versioned v2 Zod-validated localStorage persistence
  components/
    Dashboard/                              # DashboardView, PollutantTable, StagnationCard
    Routine/                                # DailyPlannerView
    IAQ/                                    # IndoorAirView
    Transit/                                # CommuteView, WhatIfSimulatorView
    Community/                              # CommunityHubView
    Navigation/                             # SidebarNav, MobileNavDrawer, TopBar, LocationSelectorModal
    shared/                                 # ErrorBoundary, ForecastChartSvg, SectionCard, StatusBanner, CopyButton
  types/vayu.ts                             # Shared Zod schemas & TypeScript domain types
  test/                                     # 7 Vitest suites (aqi, api, storage, routing, rendering, dom, a11y)
```

## Request & Data Flow

1. Browser selects or searches a city via `GET /api/locations/search?q=...` (native `<dialog>` `LocationSelectorModal`).
2. `AppContext` fetches `GET /api/air-quality?lat=...&lon=...` via `executeAirQualityFetch` (canceling superseded requests with `AbortController`).
3. Express validates query parameters with `CoordinateQuerySchema.strict()`, checks the 10-minute SHA-256 `LruTtlCache`, and concurrently queries Open-Meteo Air, Open-Meteo Weather, and optional OpenAQ v3.
4. `assembleAirQualitySnapshot` excludes OpenAQ readings older than 6 hours, computes CPCB NAQI via `computeCpcbAqi()`, and labels provenance explicitly.
5. In Daily Planner, `POST /api/routine/generate` validates the strict payload (`RoutineRequestBodySchema`), builds deterministic grounded facts (without ever fabricating missing PM2.5), calls Gemini (`gemini-4-hydrogen`) with a 15s abort timeout and JSON schema, validates output against `PersonalizedPlanSchema`, caches hits for 15 minutes, and falls back deterministically on any upstream issue.
