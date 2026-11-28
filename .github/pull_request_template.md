## Summary

- What changed and why?
- Link to relevant issue or ADR (if applicable).

## Architecture & Quality Checklist

- [ ] Monorepo boundaries respected (`@vayu/shared` has zero React/Express/Node runtime imports; `@vayu/frontend` never imports `@vayu/backend`).
- [ ] Every modified/added production file is <= 200 lines and functions stay <= 40 lines.
- [ ] Zero `any`, zero `!` non-null assertions, zero `@ts-ignore`, zero `console.*` in production code.
- [ ] Public functions and classes include JSDoc comments documenting parameters, return values, and time/space complexity.

## Verification Checklist

- [ ] `npm run typecheck` passes with 0 errors.
- [ ] `npm run lint` passes with 0 warnings and 0 errors.
- [ ] `npm run format:check` passes cleanly.
- [ ] `npm run test:coverage` passes and meets all workspace coverage thresholds (`shared >= 95% / 100% compute`, `backend >= 90% / 100% data-structures`, `frontend >= 90%`).
- [ ] `npm run build` succeeds for frontend + backend/Vercel target.
- [ ] Any UI changes verified for keyboard navigation, semantic landmarks, and zero `axe` violations.
