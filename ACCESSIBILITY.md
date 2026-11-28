# Accessibility Engineering & Verification

VayuSaathi AI is engineered for keyboard-first navigation, screen-reader clarity, native modal semantics, reduced-motion respect, and readable color contrast. (Note: Automated tests and browser audits verify these engineering practices; full WCAG conformance requires independent manual assistive-technology testing.)

## Semantic Structure & Landmarks

- **Skip Navigation**: First focusable control in `src/App.tsx` is a `Skip to main content` link targeting `<main id="main-content" tabIndex={-1}>`.
- **Single Primary Heading**: Each of the six sections renders one clear `<h1>` in `AppShell`, followed by logical `<h2>`/`<h3>`/`<h4>` subheadings with no skipped top-level landmark hierarchy.
- **Distinct Landmarks**: Persistent `<aside>` with `<nav aria-label="Primary sections">`, sticky `<header>` (`TopBar`), `<main id="main-content">`, and polite `<output aria-live="polite" aria-atomic="true">` status announcements for city switches, data loads, and pledge additions.

## Native Modal Dialogs & Focus Management (`src/hooks/useAccessibleDialog.ts`)

Both `LocationSelectorModal` and `MobileNavDrawer` use true native HTML `<dialog>` modality rather than static `<dialog open>` attributes:

- **Top-Layer Modality**: Invokes native `HTMLDialogElement.prototype.showModal()` on open and `close()` on dismissal so background page controls are natively inert.
- **Initial Focus Placement**: Moves focus immediately to the city search input (`LocationSelectorModal`) or close button (`MobileNavDrawer`) when opened.
- **Keyboard Focus Containment**: Traps `Tab` and `Shift+Tab` cyclically across focusable controls inside the open dialog.
- **Dismissal & Focus Restoration**: Supports Escape (`cancel` event and keyboard fallback), backdrop click dismissal, and close buttons, restoring focus cleanly to the exact triggering button (`Change city` or `Open navigation menu`) upon close.
- **ARIA Relationships**: Both dialogs bind explicit `aria-labelledby` and `aria-describedby` references.

## Charts, Controls, Contrast & Motion

- **Accessible Chart Alternatives**: `ForecastChartSvg.tsx` pairs the visual 24-hour SVG polyline (`role="img"` with descriptive `aria-label`) with keyboard-focusable hour selector buttons (`aria-pressed`) displaying exact time, PM2.5, and AQI values, plus an expandable tabular data breakdown.
- **Form Labels & Error Alerts**: All inputs, selects, checkboxes, and textareas have explicit `<label htmlFor>` bindings; inline validation and API errors use `role="alert"`.
- **Status Independence**: CPCB categories (`Good`, `Satisfactory`, `Moderate`, `Poor`, `Very Poor`, `Severe`, `Insufficient Data`) always display explicit text labels alongside color indicators.
- **Reduced Motion**: `src/index.css` disables `scroll-behavior: smooth` and collapses transitions/animations under `@media (prefers-reduced-motion: reduce)`.
- **Contrast**: Secondary labels and metadata across navigation, modals, and explainability cards use high-contrast slate tokens (`text-slate-600` / `text-slate-700` on white/slate-50 surfaces) with crisp `focus-visible:outline-2` teal focus rings.

## Automated Accessibility Regression Tests

- `src/test/a11y.test.tsx` verifies native `showModal()`/`close()` calls, initial focus placement, `Tab`/`Shift+Tab` wrapping, Escape and backdrop dismissal, focus restoration to the triggering control, single `<h1>` & landmark integrity across all 6 views, and form validation alerts.
- Oxlint enforces `jsx-a11y` rules with `--deny-warnings` across all components (0 warnings, 0 errors).
