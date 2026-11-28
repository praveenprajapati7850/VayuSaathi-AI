# Accessibility Engineering & Verification

VayuSaathi AI is engineered for keyboard-first navigation, screen-reader clarity, native modal semantics, reduced-motion respect, 320px mobile reflow, and WCAG 2.2 AA contrast. (Note: Automated unit/E2E audits verify engineering safeguards; formal conformance certification requires manual assistive-technology testing.)

## Semantic Structure & Landmarks

- **Skip Navigation**: First focusable control in `frontend/src/App.tsx` is a `Skip to main content` link targeting `<main id="main-content" tabIndex={-1}>`.
- **Single Primary Heading**: Each of the six sections renders one clear `<h1>` followed by logical `<h2>`/`<h3>` subheadings without skipped heading levels.
- **Distinct Landmarks**: Persistent `<aside>` with `<nav aria-label="Primary sections">`, sticky `<header>` (`TopBar`), `<main id="main-content">`, and polite `<output aria-live="polite" aria-atomic="true">` live announcements for city switches, air-quality loads, routine generation, and pledge updates.

## Native Modal Dialogs & Focus Management (`frontend/src/hooks/useAccessibleDialog.ts`)

Both `LocationSelectorModal` and `MobileNavDrawer` use true native HTML `<dialog>` modality:

- **Top-Layer Modality**: Invokes `HTMLDialogElement.prototype.showModal()` on open and `close()` on dismissal so background controls are natively inert.
- **Initial Focus Placement**: Moves focus immediately to the city search input (`LocationSelectorModal`) or close button (`MobileNavDrawer`).
- **Keyboard Focus Containment**: Traps `Tab` and `Shift+Tab` cyclically across focusable controls inside the open dialog.
- **Dismissal & Focus Restoration**: Supports Escape (`cancel` event + keydown fallback), backdrop click dismissal, and close buttons, restoring focus cleanly to the triggering control upon close.
- **ARIA Relationships**: Explicit `aria-labelledby` and `aria-describedby` bindings on both dialogs.

## Charts, Controls, Contrast & Motion

- **Accessible Chart Alternatives**: `frontend/src/components/ForecastChartSvg.tsx` pairs the visual 24-hour SVG chart (`role="img"` with descriptive `aria-label`) with keyboard-focusable hour stepper buttons (`Inspect previous/next forecast hour`), individual hour buttons (`aria-pressed`), and an expandable HTML data table (`ForecastDataTable.tsx`).
- **Form Labels & Error Alerts**: Every input, select, checkbox, and textarea has an explicit `<label htmlFor>` binding; inline validation and API errors render with `role="alert"`.
- **Status Independence**: CPCB NAQI categories (`Good`, `Satisfactory`, `Moderate`, `Poor`, `Very Poor`, `Severe`, `Insufficient Data`) always pair visible text labels with color cues.
- **Reduced Motion**: `frontend/src/index.css` respects `@media (prefers-reduced-motion: reduce)`.
- **Contrast**: Secondary labels and metadata use high-contrast slate tokens (`text-slate-600` / `text-slate-700`) with crisp `focus-visible` teal rings.

## Automated Accessibility Verification

- **Component `jest-axe` Audits (`frontend/tests/components/FeaturesAndA11y.test.tsx`)**: Runs `axe(container)` across all 6 feature modules (`DashboardView`, `DailyPlannerView`, `IndoorAirView`, `CommuteView`, `WhatIfSimulatorView`, `CommunityHubView`) asserting **0 violations**.
- **Dialog & Keyboard Tests (`frontend/tests/components/AppShellAndModal.test.tsx`, `frontend/tests/unit/hooks.test.tsx`)**: Verifies native `<dialog>` `showModal()`/`close()`, focus trapping, Escape/cancel dismissal, and focus restoration.
- **Playwright + `@axe-core/playwright` E2E (`frontend/tests/e2e/app.spec.ts`)**: Audits all 6 tabs against `wcag2a`, `wcag2aa`, `wcag21aa`, and `wcag22aa` tags plus 320px mobile reflow zero-overflow verification.
- **Static Lint**: Oxlint enforces `jsx-a11y` rules with `--deny-warnings` (**0 warnings, 0 errors**).
