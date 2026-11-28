# Data Sources, Provenance & Limitations

VayuSaathi AI integrates live environmental APIs and server-side AI generation with strict runtime Zod validation and transparent provenance labeling.

## 1. Open-Meteo Air Quality API (CAMS Global Atmospheric Model)

- **Endpoint**: `https://air-quality-api.open-meteo.com/v1/air-quality`
- **Role**: Supplies hourly `PM2.5`, `PM10`, `NO₂`, `SO₂`, `CO`, and `O₃` concentrations (past 24 hours + next 24 hours) used for rolling modelled CPCB-breakpoint estimates and hourly forecast charts.
- **Caching**: Cached server-side for **10 minutes** in `server/services/airQualityService.ts` (SHA-256 keyed LRU cache, max 100 entries; bypassable via `refresh=1`).
- **Known Limitations**: CAMS operates on a regional grid (~40–45 km resolution) and cannot capture hyper-local roadside traffic plumes, construction dust, or neighborhood waste burning.

## 2. Open-Meteo Weather & Geocoding APIs

- **Weather Endpoint**: `https://api.open-meteo.com/v1/forecast` (temperature, relative humidity, apparent temperature, 10 m wind speed for stagnation assessment).
- **Geocoding Endpoint**: `https://geocoding-api.open-meteo.com/v1/search` (city search via `GET /api/locations/search`, cached for **60 minutes**, with fallback to 8 major Indian city presets if upstream is unreachable).

## 3. OpenAQ v3 Ground-Station API (Optional)

- **Endpoint**: `https://api.openaq.org/v3/locations` (active when `OPENAQ_API_KEY` is configured on the server).
- **Role**: Supplements modelled data with nearby ground-station readings within 25 km.
- **Staleness & Provenance Policy**:
  - Readings older than **6 hours** (`MAX_STATION_AGE_MS`) are automatically excluded from current AQI computation and reported via `staleDataWarnings`.
  - Single latest OpenAQ measurements are tagged `observationBasis: 'instantaneous-snapshot'` (`meetsCoverageRule: false`) and classified as indicative — never mislabeled as official 24-hour or 8-hour CPCB regulatory averages.

## 4. Google Gemini API (`@google/genai`)

- **Model**: `gemini-4-hydrogen` invoked server-side via `POST /api/routine/generate` (`server/services/geminiRoutineService.ts`).
- **Role**: Synthesizes household-calibrated daily clean-air routines and **"Why This, Why Now?"** explainability cards in **5 languages** (English, Hindi, Marathi, Tamil, Bengali).
- **Grounding & Fallback**:
  - Prompt context is built strictly from real fetched/computed numbers (`server/services/routine/promptBuilder.ts`). Missing PM2.5 is passed explicitly as unavailable — never replaced by a silent fallback number.
  - Enforces a 15-second `AbortController` timeout and validates all outputs against `PersonalizedPlanSchema`.
  - If `GEMINI_API_KEY` is unset, rate-limited, timed out, or returns invalid output, `server/services/routine/fallbackBuilder.ts` delivers a validated deterministic forecast-grounded routine with clear disclosure.
  - Validated responses are cached server-side for **15 minutes** (SHA-256 keyed LRU cache, max 100 entries).
