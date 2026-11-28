# Security Architecture & Controls

VayuSaathi AI implements defense-in-depth across HTTP transport headers, origin validation, request bounds, rate limiting, server-side secret isolation, prompt-injection hardening, and client storage validation.

## Server-Side Security Controls

| Control | Implementation | Details |
| :--- | :--- | :--- |
| **Security Headers** | `server/middleware/helmet.ts` | Sets `Content-Security-Policy` (strict in production, Vite-compatible in dev), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (denying camera/microphone/geolocation/payment/usb), `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, and `Strict-Transport-Security` (production). Disables `X-Powered-By`. |
| **Strict Exact-Origin CORS** | `server/middleware/cors.ts` | Parses `ALLOWED_ORIGINS` and `APP_URL` via `new URL()`, rejecting wildcards (`*`), credentials, non-HTTP(S) schemes, and URL paths. Same-origin verification uses only the authoritative `Host` header — client-spoofable `X-Forwarded-Host` headers are never trusted. Handles `OPTIONS` preflight explicitly (`204` for allowed, `403` for unauthorized) with `Vary: Origin`. |
| **Deployment-Aware Proxy Trust** | `server.ts` (`resolveTrustProxySetting`) | Express `trust proxy` defaults to `false` in direct/local environments so spoofed `X-Forwarded-For` headers cannot bypass IP rate limits. Enables 1 trusted hop automatically only in Cloud Run (`K_SERVICE`) or HTTPS `APP_URL` deployments, or via explicit `TRUST_PROXY` env (`false`/`0`, `true`, `1`–`5`). |
| **Bounded Sliding-Window Rate Limiting** | `server/middleware/rateLimit.ts` | Dual sliding-window limiters: general `/api/*` (default 60 req/min/IP) and AI `POST /api/routine/generate` (default 15 req/min/IP). Strictly bounds memory via `maxBuckets` (default 2,000) with expired-bucket pruning and LRU eviction. Emits `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `Retry-After` on HTTP `429`. |
| **Strict Zod Input & Body Validation** | `server/middleware/validators.ts` | Express JSON body limit capped at `64kb` (oversized requests return `413`). Every endpoint enforces `.strict()` Zod schemas: `GET /api/locations/search` (`LocationSearchQuerySchema`), `GET /api/air-quality` (`CoordinateQuerySchema`), and `POST /api/routine/generate` (`RoutineRequestBodySchema`). |
| **Prompt-Injection & Output Defense** | `server/middleware/validators.ts`, `server/services/routine/promptBuilder.ts`, `server/services/geminiRoutineService.ts` | `sanitizeFreeText` strips control characters, Unicode bidi overrides, backticks, angle/curly/square brackets, and excessive whitespace from user notes. Gemini system instructions treat user notes as passive lifestyle context only, and every AI response is validated against `PersonalizedPlanSchema` before returning to clients. |
| **Error Sanitization** | `server/middleware/errorHandler.ts`, `server/services/routine/fallbackBuilder.ts` | Malformed JSON (`400`), payload limits (`413`), upstream outages (`502`), and Gemini errors (`429`/`503`/`401`/timeouts) are mapped to clean, user-safe messages without exposing stack traces, internal IPs, or raw provider JSON. |
| **Server-Side Secret Isolation** | `server/services/geminiRoutineService.ts`, `server/services/airQuality/providers.ts` | `GEMINI_API_KEY` and `OPENAQ_API_KEY` are read exclusively on the Node.js server. Production bundle scan confirms zero API keys or secret identifiers appear in `dist/`. |

## Browser Storage & Retention Policy

VayuSaathi AI uses **no authentication accounts, cookies, or third-party analytics trackers**. Only non-sensitive user preferences are stored locally in the user's browser via `src/services/storage.ts` under versioned (`v2`) Zod-validated envelopes:

- `vayusaathi.location.v2` — Last selected city name and public coordinates.
- `vayusaathi.profile.v2` — Household sensitivity flags, preferred commute mode/distance, cooking fuel, purifier availability, language, and optional routine note (≤200 characters).
- `vayusaathi.pledges.v2` — Personal household clean-air pledge checklist items.

Corrupted JSON, invalid schema values, or unsupported future envelope versions are safely discarded and reset to defaults without crashing. Users can clear all stored preferences at any time via standard browser site-data controls.

## Verification Evidence

- **Automated Security Tests (`src/test/api.test.ts`, `src/test/storage.test.ts`)**: Verifies Helmet headers, exact-origin allowlist & wildcard rejection, `OPTIONS` preflight, blocked `X-Forwarded-Host` spoofing, blocked `X-Forwarded-For` rate-limit spoofing when `trustProxy: false`, bounded rate-limiter bucket eviction, `413` payload limits, strict extra-field rejection, safe `502` error sanitization, and corrupted `localStorage` resilience.
- **Dependency Audit**: `bun audit` reports **0 known vulnerabilities** across 345 packages.
- **Bundle Secret Scan**: `grep` scan across `dist/` confirms zero matches for `GEMINI_API_KEY`, `OPENAQ_API_KEY`, or key prefixes (`AIza...`, `sk-...`).
