# VayuSaathi AI — Indian CPCB Air-Quality & Clean-Air Lifestyle Workspace

VayuSaathi AI is a full-stack TypeScript monorepo built for Indian urban households to understand live and 24-hour forecast air quality under the official **Indian CPCB National Air Quality Index (NAQI)** methodology, generate grounded **"Why This, Why Now?"** daily routines, size indoor HEPA air purifiers (CADR/ACH), compare commute operational CO₂ and inhaled PM2.5 trade-offs, run What-If modal-shift simulations, and organize household clean-air pledges.

## Monorepo Architecture (`npm workspaces`)

- **`@vayu/shared` (`shared/`)**: Pure zero-IO scientific computation kernel (CPCB NAQI binary-search breakpoints, O(n) prefix-sum rolling averages, O(n) two-pointer + monotonic-deque activity windows, O(n log k) bounded Top-K heap, O(m) `PrefixTrie`, indoor/commute/stagnation models), constants, and shared Zod schemas.
- **`@vayu/backend` (`backend/`)**: Dependency-injected Express 5 server (`createApp(deps)`), O(1) `LruTtlCache`, O(1) `InFlightCoalescer`, amortized O(1) `SlidingWindowRateLimiter`, Helmet CSP, exact-origin CORS, Zod-validated `env.ts`, structured JSON logger with secret redaction, Open-Meteo/OpenAQ providers (6h staleness exclusion), and server-side `@google/genai` routine orchestration with deterministic fallback.
- **`@vayu/frontend` (`frontend/`)**: React 19 + Tailwind CSS v4 feature-sliced SPA (`dashboard`, `routine`, `indoor-air`, `commute`, `what-if`, `community`) with split state/action contexts, `PrefixTrie` offline-resilient city autocomplete, native `<dialog>` modality, and Zod-validated API & storage clients.
- **`api/index.ts`**: Thin Vercel serverless entry point exporting the Express app (`vercel.json` builds `frontend/dist` and routes `/api/*` to `api/index.ts`).

## Six Core Modules

1. **Air Quality Dashboard** — 6-pollutant Indian CPCB NAQI computation (`PM2.5`, `PM10`, `NO₂`, `SO₂`, `CO`, `O₃`), explicit separation of official regulatory station averages vs indicative modelled estimates, 24-hour keyboard-accessible SVG forecast chart + data table, contiguous lower-exposure window finder, and meteorological stagnation indicator.
2. **Daily Planner ("Why This, Why Now?")** — Household-calibrated daily schedule in English, Hindi, Marathi, Tamil, or Bengali with explicit triggers, timing rationale, household fit, assumptions, freshness, confidence level, and limitations.
3. **Indoor Air (CADR & Scenarios)** — Room-volume HEPA CADR sizing (3, 4, and 5 ACH) and transparent steady-state indoor PM2.5 scenario modeling.
4. **Commute Comparison** — Operational CO₂ emissions (India grid-mix & fuel factors) and modelled inhaled PM2.5 dose across 8 urban transport modes.
5. **What-If Simulator** — Side-by-side baseline vs target shift simulator quantifying annual CO₂ deltas, inhaled particulate trade-offs, and travel time changes.
6. **Community Hub** — Local-only versioned Zod-validated household clean-air pledges and copy-ready municipal air-pollution reporting templates.

## API Endpoints

- `GET /api/health` — Service health, provider configuration flags, and bounded LRU cache metrics.
- `GET /api/locations/search?q=<query>` — Zod-validated city geocoding with major Indian city presets.
- `GET /api/air-quality?lat=<lat>&lon=<lon>[&name=...&region=...&country=...&refresh=1]` — Parallel Open-Meteo + optional OpenAQ snapshot with CPCB NAQI computation.
- `POST /api/routine/generate` — Grounded Gemini routine generation with deterministic fallback and SHA-256 caching.

## Environment Variables (`.env.example`)

- `GEMINI_API_KEY` — Server-side Gemini API key (optional; deterministic fallback active when omitted).
- `OPENAQ_API_KEY` — Optional OpenAQ v3 API key for nearby station snapshots.
- `APP_URL` — Deployed application origin (auto-added to CORS allowlist).
- `ALLOWED_ORIGINS` — Optional comma-separated exact `http://` / `https://` origins permitted by CORS.
- `TRUST_PROXY` — Optional Express proxy-hop setting (`false`/`0`, `true`, or `1`–`5`).
- `LOG_LEVEL` — Structured JSON log threshold (`debug`, `info`, `warn`, `error`, `silent`).

## Quick Start & Quality Gates

```bash
npm install
npm run dev            # Start Express 5 + Vite 8 dev server on http://localhost:3000
npm run typecheck      # Strict TypeScript check across all 3 workspaces + root
npm run lint           # Oxlint --deny-warnings across all 164 files (0 warnings/errors)
npm run format:check   # Prettier formatting check
npm run test:coverage  # Run all 14 Vitest suites (70 tests) with enforced V8 thresholds
npm run bench          # Run Vitest 5 DSA micro-benchmarks (shared + backend)
npm run build          # Build frontend/dist + verify Vercel api/index.ts bundle
npm run check          # Full CI verification pipeline
```

## Documentation Index

- [Architecture & ADRs](docs/ARCHITECTURE.md)
- [Algorithms, Complexity & Benchmarks](docs/ALGORITHMS.md)
- [Scientific Methodology](docs/METHODOLOGY.md)
- [Data Sources & Provenance](docs/DATA_SOURCES.md)
- [Code Quality](docs/CODE_QUALITY.md)
- [Security](docs/SECURITY.md)
- [Efficiency](docs/EFFICIENCY.md)
- [Testing & Coverage](docs/TESTING.md)
- [Accessibility](docs/ACCESSIBILITY.md)
- [Problem Alignment Matrix](docs/PROBLEM_ALIGNMENT.md)
- [Contributing Guide](CONTRIBUTING.md)
- [License (MIT)](LICENSE)
