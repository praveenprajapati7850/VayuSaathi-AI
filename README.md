# VayuSaathi AI — Indian CPCB Air-Quality & Clean-Air Lifestyle Workspace

VayuSaathi AI is a full-stack TypeScript web application built for Indian urban households to understand real-time and 24-hour forecast air quality under the official **Indian CPCB National Air Quality Index (NAQI)** methodology, plan lower-exposure daily routines with grounded **"Why This, Why Now?"** explanations, size indoor HEPA air purifiers (CADR/ACH), compare commute operational CO₂ and particulate exposure trade-offs, run "What-If" modal-shift simulations, and organize household clean-air pledges.

## Architecture & Tech Stack

- **Frontend**: React 19, TypeScript (strict), Tailwind CSS v4, Lucide Icons, Zod runtime response & storage validation.
- **Backend**: Express 5 (`server.ts`), modular provider & routine services (`server/services/airQuality/*`, `server/services/routine/*`), Helmet-equivalent CSP/headers, strict exact-origin CORS, bounded-memory sliding-window rate limiting, SHA-256 bounded LRU+TTL caching (`server/cache/lruTtlCache.ts`).
- **AI Engine**: Server-side `@google/genai` SDK (`gemini-4-hydrogen`) with strict JSON schema, timeout abort, prompt-injection sanitization, deterministic forecast-grounded fallback, and full explainability (`whyThis`, `whyNow`, `householdFit`, `whatIsImpact`, `assumptions`, `confidenceLevel`, `limitations`).
- **Live Data Sources**: Open-Meteo Air Quality (CAMS), Open-Meteo Weather, Open-Meteo Geocoding, and optional OpenAQ v3 ground-station snapshots (with strict 6-hour staleness exclusion).
- **Quality & Verification**: Oxlint (`--deny-warnings`, 183 rules), `tsc --noEmit`, Vitest + V8 coverage (`npm run test:coverage`), Vite 8 with Rolldown vendor code-splitting.

## Six Core Modules

1. **Air Quality Dashboard** — Indian CPCB NAQI sub-index computation (PM2.5, PM10, NO₂, SO₂, CO, O₃), explicit distinction between official regulatory station averages and indicative modelled estimates, 24-hour interactive SVG forecast chart with keyboard-accessible hour buttons, contiguous lower-exposure window finder, and meteorological stagnation indicator.
2. **Daily Planner ("Why This, Why Now?")** — Household-calibrated daily schedule in English, Hindi, Marathi, Tamil, or Bengali with explicit environmental trigger, timing rationale, household fit, calculation assumptions, data freshness, confidence level, and limitations.
3. **Indoor Air (CADR & Scenarios)** — Room-volume HEPA CADR sizing for 3, 4, and 5 ACH plus transparent steady-state indoor PM2.5 scenario modeling (explicitly labeled as modelled scenarios, never sensor readings).
4. **Commute Comparison** — Operational CO₂ emissions (documented India grid-mix & tailpipe factors) and modelled inhaled PM2.5 dose across 7 urban transport modes.
5. **What-If Simulator** — Side-by-side baseline vs. target mode simulator calculating annual CO₂ deltas, inhaled particulate trade-offs, and travel time changes.
6. **Community Hub** — Local-only household clean-air pledges (validated via versioned Zod schemas in `localStorage`) and municipal dust/waste reporting templates.

## API Endpoints

- `GET /api/health` — Service status, provider configuration flags, and bounded LRU cache metrics.
- `GET /api/locations/search?q=<query>` — Zod-validated city geocoding with major Indian city presets fallback.
- `GET /api/air-quality?lat=<lat>&lon=<lon>[&name=...&region=...&country=...&refresh=1]` — Parallel Open-Meteo + optional OpenAQ snapshot with CPCB NAQI computation.
- `POST /api/routine/generate` — Grounded Gemini routine generation with deterministic fallback, strict Zod validation, and SHA-256 response caching.

## Environment Variables (`.env.example`)

- `GEMINI_API_KEY` — Server-side Gemini API key (never exposed to browser).
- `OPENAQ_API_KEY` — Optional OpenAQ v3 API key for nearby station snapshots.
- `APP_URL` — Deployed application origin (auto-added to CORS allowlist).
- `ALLOWED_ORIGINS` — Optional comma-separated exact `http://` / `https://` origins permitted by CORS (wildcards rejected).
- `TRUST_PROXY` — Optional Express proxy-hop setting (`false`/`0`, `true`, or `1`–`5`; defaults to `1` only behind Cloud Run / HTTPS `APP_URL`, otherwise `false`).

## Scripts

```bash
npm run dev            # Start Express 5 + Vite middleware server on port 3000
npm run typecheck      # Strict TypeScript check (tsc --noEmit)
npm run lint           # Oxlint --deny-warnings across src/, server/, and configs
npm run test:run       # Run all 7 Vitest test suites (57 tests)
npm run test:coverage  # Run Vitest with V8 statement/branch/function/line coverage
npm run build          # Production Vite 8 build with Rolldown vendor splitting
npm start              # Serve production build from Express 5
```

## Documentation Index

- [Architecture](docs/ARCHITECTURE.md)
- [Scientific Methodology](docs/METHODOLOGY.md)
- [Data Sources & Provenance](docs/DATA_SOURCES.md)
- [Code Quality](CODE_QUALITY.md)
- [Security](SECURITY.md)
- [Efficiency](EFFICIENCY.md)
- [Testing & Coverage](TESTING.md)
- [Accessibility](ACCESSIBILITY.md)
- [Problem Alignment Matrix](PROBLEM_ALIGNMENT.md)
