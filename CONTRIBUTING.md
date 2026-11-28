# Contributing to VayuSaathi AI

Thank you for helping improve VayuSaathi AI. This repository uses an npm workspaces monorepo (`@vayu/shared`, `@vayu/backend`, `@vayu/frontend`) with strict static analysis, algorithmic complexity guarantees, and automated coverage gates.

## Prerequisites

- Node.js `>= 20`
- npm `>= 10`

## Local Development

```bash
npm install
npm run dev          # Express 5 API + Vite 8 dev middleware on http://localhost:3000
```

## Workspace Boundaries

- `shared/` (`@vayu/shared`): Pure domain logic, CPCB NAQI methodology, DSA helpers, constants, and Zod contracts. Must have **zero** React, Express, DOM, or Node-specific runtime imports.
- `backend/` (`@vayu/backend`): Express 5 API, DI factory (`createApp(deps)`), O(1) data structures (`LruTtlCache`, `InFlightCoalescer`, `SlidingWindowRateLimiter`), structured JSON logger, Zod env validation, and upstream providers.
- `frontend/` (`@vayu/frontend`): React 19 + Tailwind CSS v4 feature-sliced SPA with split state/action contexts, `PrefixTrie` autocomplete, and native `<dialog>` accessibility.
- `api/index.ts`: Thin Vercel serverless entry importing `createApp` from `@vayu/backend`.

## Quality & Testing Gates

Before opening a pull request, run the full check pipeline:

```bash
npm run check        # typecheck + lint + format:check + test:coverage + build
npm run bench        # Vitest 5 DSA micro-benchmarks (shared + backend)
```

### Coding Standards

- Strict TypeScript (`strict`, `noUncheckedIndexedAccess`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `exactOptionalPropertyTypes`, `noImplicitOverride`).
- Zero `any`, zero `!` non-null assertions, zero `@ts-ignore`, and zero `console.*` in production code.
- Keep every production file <= 200 lines and functions concise and single-purpose.
- Never fabricate missing pollutant readings or silently substitute default concentrations; surface explicit `Insufficient Data` states.
- All tests must run deterministically without real network calls or API keys (inject fakes via `createApp(deps)` or Vitest spies).
