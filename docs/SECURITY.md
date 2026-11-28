# Security Reference (Docs Mirror)

For the full, authoritative security controls table, browser storage retention policy, and verification evidence, see the root [`SECURITY.md`](../SECURITY.md).

## Quick Summary of Enforced Defenses

- **Headers (`server/middleware/helmet.ts`)**: CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `CORP`, production `HSTS`, `X-Powered-By` disabled.
- **CORS (`server/middleware/cors.ts`)**: Exact-origin allowlist via `ALLOWED_ORIGINS` and `APP_URL`, wildcard rejection, authoritative `Host`-only same-origin check (no `X-Forwarded-Host` bypass), explicit `OPTIONS` preflight handling.
- **Proxy Trust (`server.ts`)**: `resolveTrustProxySetting()` defaults to `false` locally and enables `1` hop only behind Cloud Run (`K_SERVICE`), HTTPS `APP_URL`, or explicit `TRUST_PROXY`.
- **Rate Limiting (`server/middleware/rateLimit.ts`)**: Bounded-memory (`maxBuckets = 2000`) sliding-window per-IP limits on `/api/*` (60/min) and `POST /api/routine/generate` (15/min) with `X-RateLimit-*` and `Retry-After` headers.
- **Validation (`server/middleware/validators.ts`)**: `64kb` JSON cap (`413`) and `.strict()` Zod schemas on `/api/locations/search`, `/api/air-quality`, and `/api/routine/generate`.
- **Secret Isolation**: `GEMINI_API_KEY` and `OPENAQ_API_KEY` stay strictly server-side; verified zero matches in `dist/`.
- **Client Storage (`src/services/storage.ts`)**: Versioned (`v2`) Zod-validated `localStorage` for non-sensitive preferences (`location`, `profile`, `pledges`) with safe corruption/quota fallbacks.
