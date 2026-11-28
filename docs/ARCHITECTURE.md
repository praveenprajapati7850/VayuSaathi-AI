# System Architecture

VayuSaathi AI is organized as a strict three-workspace TypeScript monorepo (`@vayu/shared`, `@vayu/backend`, `@vayu/frontend`) plus a thin Vercel serverless entry (`api/index.ts`). Each workspace has clear dependency boundaries, strict file-size budgets (every production source file <= 200 lines), and full dependency injection for deterministic testing.

## High-Level Architecture Diagram

```mermaid
flowchart TB
  subgraph Browser["@vayu/frontend (React 19 + Tailwind v4 SPA)"]
    Shell["App.tsx + AppRouter (6 Feature Modules)"]
    Ctx["Split Contexts (AppStateContext / AppActionsContext)"]
    Trie["PrefixTrie O(m) City Autocomplete + Debounce + AbortController"]
    Client["Typed apiClient (Zod Runtime Validation)"]
    Shell --> Ctx --> Client
    Shell --> Trie
  end

  subgraph Edge["Vercel Serverless (api/index.ts) / Node Express 5 (@vayu/backend)"]
    AppFactory["createApp(deps) — Dependency-Injected Express 5 App"]
    MW["Helmet CSP + Strict Exact-Origin CORS + O(1) SlidingWindowRateLimiter + Zod Validators"]
    AQ["AirQualityService (LruTtlCache O(1) + InFlightCoalescer O(1))"]
    RT["RoutineService (Gemini @google/genai + Deterministic Fallback)"]
    Log["Structured JSON Logger (Secret Redaction)"]
    AppFactory --> MW --> AQ
    MW --> RT
    AQ --> Log
    RT --> Log
  end

  subgraph Shared["@vayu/shared (Pure Zero-IO Domain & DSA Kernel)"]
    CPCB["CPCB NAQI Engine (Binary Search O(log k) + Prefix-Sum O(n))"]
    Win["Activity Windows (Two-Pointer O(n) + Monotonic Deque O(n))"]
    Models["CADR Sizing, Indoor Scenarios, Commute CO2, Inhaled PM2.5, What-If, Stagnation"]
    DSA["selectTopK Heap O(n log k), PrefixTrie O(m), Sorted Series Merge O(n+m)"]
    Zod["Shared Zod Request/Response Contracts & Constants"]
  end

  subgraph Providers["External Data Providers (Server-Side Only)"]
    OM["Open-Meteo Air Quality (CAMS) + Weather + Geocoding"]
    OAQ["OpenAQ v3 Ground Stations (6h Staleness Exclusion)"]
    GEM["Google Gemini API (@google/genai)"]
  end

  Client -->|"/api/air-quality, /api/locations/search, /api/routine/generate"| AppFactory
  AQ --> OM
  AQ --> OAQ
  RT --> GEM
  Browser -. "imports pure types, schemas & compute" .-> Shared
  Edge -. "imports pure types, schemas & compute" .-> Shared
```

## Monorepo Workspace Layout

```text
vayusaathi-ai/
├── package.json                      # npm workspaces root + quality/bench/check scripts
├── tsconfig.base.json                # Shared strict TS compiler baseline
├── vercel.json                       # Builds frontend/dist + serves api/index.ts serverless function
├── api/index.ts                      # Thin Vercel adapter delegating to createApp()
├── shared/                           # @vayu/shared — ZERO React, Express, DOM, or Node IO
│   ├── src/
│   │   ├── compute/                  # CPCB binary-search, prefix-sum, two-pointer windows, heap, trie, models
│   │   ├── constants/                # CPCB breakpoints, transport factors, preset cities, thresholds
│   │   ├── schemas/                  # Zod contracts shared between frontend & backend
│   │   └── types/                    # Domain & Result<T, E> types
│   └── tests/                        # Unit, fast-check property proofs, Vitest 5 benchmarks
├── backend/                          # @vayu/backend — Express 5 + DI + O(1) data structures
│   ├── src/
│   │   ├── config/                   # Zod-validated env.ts + deployment-aware trustProxy
│   │   ├── data-structures/          # LruTtlCache O(1), InFlightCoalescer O(1), SlidingWindowRateLimiter O(1)
│   │   ├── middleware/               # Helmet, strict CORS, rateLimit, Zod validators, errorHandler
│   │   ├── routes/                   # /api/health, /api/locations, /api/air-quality, /api/routine
│   │   ├── services/                 # Open-Meteo/OpenAQ providers, snapshot assembler, Gemini routine service
│   │   ├── utils/                    # Structured JSON logger with secret redaction, timeout fetch
│   │   ├── app.ts                    # Pure createApp(deps) factory (zero side effects on import)
│   │   └── server.ts                 # Standalone Node / dev Vite middleware host
│   └── tests/                        # In-memory fakes, unit, supertest integration, benchmarks
└── frontend/                         # @vayu/frontend — React 19 + Tailwind CSS v4
    ├── src/
    │   ├── app/                      # AppProviders, AppRouter, navConfig
    │   ├── components/               # Shared UI (ErrorBoundary, ForecastChartSvg, SectionCard) & layout
    │   ├── context/                  # Split AppStateContext + AppActionsContext + memoized selectors
    │   ├── features/                 # dashboard/, routine/, indoor-air/, commute/, what-if/, community/
    │   ├── hooks/                    # useAccessibleDialog, useAirQualitySnapshot, useLocationSearch, etc.
    │   ├── services/                 # Zod-validated apiClient + versioned localStorage envelopes
    │   └── utils/                    # CPCB styling helpers & bounded form parsers
    └── tests/                        # Unit, RTL+jest-axe component, Zod contract, Playwright E2E
```

## Architecture Decision Records (ADRs)

### ADR-001: Three-Workspace Monorepo (`@vayu/shared`, `@vayu/backend`, `@vayu/frontend`)

- **Context**: Duplicating CPCB NAQI math or Zod schemas between client and server causes contract drift and inconsistent health disclosures.
- **Decision**: Extract all pure calculations, constants, DSA primitives, and Zod contracts into `@vayu/shared` with zero React/Express/Node runtime dependencies. Both `@vayu/backend` and `@vayu/frontend` consume `@vayu/shared` directly.
- **Consequence**: 100% shared contract fidelity, 100% statement/branch/function/line coverage on `shared/src/compute/**`, and instant zero-network verification.

### ADR-002: Dependency-Injected `createApp(deps)` Factory

- **Context**: Express apps that read `process.env`, bind ports, or instantiate global caches at module-import time are brittle in serverless environments and hard to test cleanly.
- **Decision**: `backend/src/app.ts` exports `createApp(deps)` accepting clock, logger, fetch client, caches, coalescers, rate limiters, and Gemini client factory. `backend/src/server.ts` and `api/index.ts` are thin adapters around `createApp()`.
- **Consequence**: Full supertest integration suite runs deterministically with zero real HTTP calls and zero API keys.

### ADR-003: Honest Indian CPCB NAQI Provenance & Zero Fabricated Defaults

- **Context**: Instantaneous single-hour modelled forecasts are frequently mislabelled as official 24-hour CPCB AQI, and missing PM2.5 values are often masked with arbitrary constants.
- **Decision**: Separate `official-cpcb-measured` (verified station 24h/8h averages meeting 16/24h or 6/8h coverage rules) from `indicative-modelled-estimate` (CAMS forecast breakpoints), exclude OpenAQ readings older than 6 hours, and return explicit `Insufficient Data` when pollutants are unavailable.
- **Consequence**: Transparent scientific integrity across Dashboard, Daily Planner, Indoor Air, and Commute modules.

### ADR-004: O(1) Caching, In-Flight Coalescing & Head-Indexed Rate Limiting

- **Context**: Naive scan eviction and per-request `Array.filter` rate-limit pruning degrade linearly under traffic spikes, while concurrent identical requests cause upstream stampedes.
- **Decision**: Implement `LruTtlCache<K, V>` using Map insertion-order recency + O(1) LRU eviction, `InFlightCoalescer<K, V>` to deduplicate concurrent upstream calls, and `SlidingWindowRateLimiter` using a head-indexed deque with periodic compaction.
- **Consequence**: Predictable amortized O(1) memory-bounded latency under concurrency (see [docs/ALGORITHMS.md](ALGORITHMS.md)).

### ADR-005: Split React State/Action Contexts & Offline-Resilient `PrefixTrie` Autocomplete

- **Context**: Monolithic React contexts trigger avoidable re-renders when actions are referenced, and remote geocoding outages previously cleared the city picker list.
- **Decision**: Split `AppStateContext` and `AppActionsContext` with focused selector hooks, and index `PRESET_LOCATIONS` in a `PrefixTrie` for instant O(m) offline/fallback city search paired with 250ms debouncing and `AbortController` cancellation.
- **Consequence**: Smooth UI responsiveness and reliable city switching even when upstream geocoding is temporarily unreachable.
