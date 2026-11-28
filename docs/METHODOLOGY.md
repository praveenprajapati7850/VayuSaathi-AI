# Scientific & Environmental Methodology

All mathematical models live in `src/lib/compute/` as pure, deterministic TypeScript functions with zero React, DOM, or network dependencies.

## 1. Indian CPCB National Air Quality Index (NAQI) (`cpcb.ts`)

- **Standard**: Official Central Pollution Control Board (CPCB) / IIT Kanpur Indian NAQI scale (`0`–`500`) across 6 categories:
  - `Good` (0–50), `Satisfactory` (51–100), `Moderate` (101–200), `Poor` (201–300), `Very Poor` (301–400), `Severe` (401–500).
- **Pollutants & Averaging Periods**:
  - 24-hour required averaging (`≥16` valid hourly readings): `PM2.5` (µg/m³), `PM10` (µg/m³), `NO₂` (µg/m³), `SO₂` (µg/m³).
  - 8-hour required averaging (`≥6` valid hourly readings): `CO` (mg/m³), `O₃` (µg/m³).
- **Minimum Pollutant Rule**: Computing an AQI requires at least **3 valid non-stale pollutants**, including **`PM2.5` or `PM10`**. Otherwise, the result returns `Insufficient Data` (`aqi: null`).
- **Official vs. Indicative Classification**:
  - `official-cpcb-measured` requires `>=3` non-stale station measurements (including PM2.5 or PM10) where every pollutant's `observationBasis` matches its exact required averaging period (`24h-verified-average` for 24h pollutants; `8h-verified-average` for 8h pollutants) and satisfies minimum coverage.
  - Modelled forecast averages (`rolling-model-average`) or single station snapshots (`instantaneous-snapshot`) are explicitly classified as `indicative-modelled-estimate` — never labeled as official regulatory bulletins.
- **Severe Open-Ended Band (>400)**: Continues linearly from the preceding `Very Poor` slope per documented CPCB/IITK continuation methodology, capping at 500 with explicit disclosure (`exceedsSevereScaleCeiling: true` + `severeScaleNote`).

## 2. Forecast Activity-Window Analysis (`activityWindows.ts`)

- Validates every ISO timestamp and enforces strict 60-minute contiguous intervals (gaps, duplicates, or non-hourly series are never stitched together into fake consecutive blocks).
- Applies household-sensitivity thresholds (e.g., tighter AQI ceilings for asthma/respiratory, children, elderly, and pregnant household members).
- Explicitly separates **lower modelled exposure** from **medical safety**; never labels any window universally safe.

## 3. Indoor Air CADR & Steady-State Scenarios (`indoorCadr.ts`, `indoorScenario.ts`)

- **CADR Sizing**: Computes room volume (`m³`) from clamped dimensions (`ft` converted to `m`) and derives required Clean Air Delivery Rate (`m³/h`) for 3, 4, and 5 Air Changes per Hour (`ACH = CADR / Volume`).
- **Scenario Modeling**: Separates deterministic CADR sizing from steady-state mass-balance indoor PM2.5 scenarios (accounting for outdoor infiltration factor, cooking fuel source term, ventilation state, and purifier CADR). Returns `unavailable` when outdoor PM2.5 is missing — never defaults to a fabricated concentration.

## 4. Commute Emissions, Particulate Exposure & What-If Shifts (`commuteEmissions.ts`, `particulateExposure.ts`, `impactComparison.ts`)

- **Operational CO₂**: Uses documented per-passenger-km operational factors (`kg CO₂/pkm`) calibrated for Indian urban transit (including India electricity grid intensity for Metro Rail and EV cars). Excludes lifecycle vehicle manufacturing emissions (explicitly disclosed).
- **Inhaled PM2.5 Dose**: Models per-trip inhaled PM2.5 (`µg`) using ambient PM2.5, mode-specific microenvironment penetration/roadside ratio, average speed, and physiological minute ventilation rate. Returns `null` when ambient PM2.5 is unavailable.
- **What-If Delta**: Calculates annual operational CO₂ change (including negative/worse deltas when shifting toward higher-emission modes), inhaled PM2.5 trade-off, and travel time delta.

## 5. Atmospheric Stagnation (`stagnation.ts`)

- Evaluates dispersion risk (`Low`, `Moderate`, `Elevated`) only when valid wind speed, humidity, and temperature data are present; returns an explicit insufficient-meteorology state otherwise.
