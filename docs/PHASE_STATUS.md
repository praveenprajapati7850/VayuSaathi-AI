# Project Engineering Status

## Completed Milestones

- **Modular Refactor & Architecture Hygiene**:
  - Split oversized backend services into focused modules (`server/services/airQuality/providers.ts`, `snapshotBuilder.ts`, `server/services/routine/promptBuilder.ts`, `fallbackBuilder.ts`).
  - Unified `AppContext` air-quality fetch lifecycle with `AbortController` and monotonic request sequence protection.
  - Added React `ErrorBoundary` around module views and versioned (`v2`) Zod-validated `localStorage` persistence.
  - Pruned unused legacy dependencies (`motion`, `eslint`, `@babel/*`, `autoprefixer`, `globals`, `typescript-eslint`); `bun audit` confirms 0 vulnerabilities across 345 packages.
- **Security Hardening**:
  - Enforced strict exact-origin CORS parsing (`ALLOWED_ORIGINS` + `APP_URL`, wildcard rejection, authoritative `Host` header only — removing `X-Forwarded-Host` bypass, proper `OPTIONS` preflight).
  - Implemented deployment-aware `resolveTrustProxySetting()` so local/direct runs ignore spoofed `X-Forwarded-For` headers.
  - Added bounded memory caps (`maxBuckets = 2000`) and `X-RateLimit-*` headers to sliding-window rate limiters.
  - Added strict Zod validation to `GET /api/locations/search` and `.strict()`/`.finite()` bounds across all API schemas.
- **Accessibility & Native Modality**:
  - Replaced static `<dialog open>` overlays with real native `showModal()`/`close()` dialogs via `src/hooks/useAccessibleDialog.ts`, complete with initial focus placement, `Tab`/`Shift+Tab` focus containment, Escape/backdrop dismissal, and focus restoration to trigger elements.
  - Added `prefers-reduced-motion: reduce` smooth-scroll disabling and higher-contrast metadata labels.
- **Scientific Accuracy & Explainability**:
  - Fixed `isOfficialMeasuredPollutant()` to verify exact CPCB required averaging period (`24h` vs `8h`) matching.
  - Expanded every "Why This, Why Now?" recommendation card with `householdFit`, `assumptions`, `confidenceLevel`, `limitations`, CPCB classification badge, and data freshness note.
- **Testing & Build Verification**:
  - 7 Vitest suites, **57/57 tests passing**, **87.00% line coverage overall** (**96.52% lines / 100% functions** on `src/lib/compute/*`, **92.79% lines / 100% functions** on `server/middleware/*`, **100% lines** on `storage.ts` and `airQualityService.ts`).
  - `tsc --noEmit`: 0 errors. `oxlint --deny-warnings`: 0 warnings, 0 errors.
  - `vite build`: 0 warnings, 618ms with Rolldown vendor chunk splitting, zero secrets in `dist/`.
