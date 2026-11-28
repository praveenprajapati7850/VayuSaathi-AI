import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppShell } from '../App';
import { AppProvider } from '../context/AppContext';
import { buildPollutantMeasurement, computeCpcbAqi } from '../lib/aqiCompute';
import { DEFAULT_LOCATION } from '../services/apiClient';
import type { AirQualitySnapshot, NavTabId } from '../types/vayu';

function buildRenderSnapshot(pm25: number | null = 95): AirQualitySnapshot {
  const pollutants = [
    buildPollutantMeasurement('pm25', pm25, 'openmeteo-model', {
      observationBasis: 'rolling-model-average',
      observationCount: 24,
      meetsCoverageRule: true,
    }),
    buildPollutantMeasurement('pm10', 140, 'openmeteo-model', {
      observationBasis: 'rolling-model-average',
      observationCount: 24,
      meetsCoverageRule: true,
    }),
    buildPollutantMeasurement('no2', 42, 'openmeteo-model', {
      observationBasis: 'rolling-model-average',
      observationCount: 24,
      meetsCoverageRule: true,
    }),
  ];

  return {
    location: DEFAULT_LOCATION,
    fetchedAtIso: new Date().toISOString(),
    primarySource: 'openmeteo-model',
    sourceLabel: 'Modelled Air-Quality Estimate (Open-Meteo CAMS)',
    sourceLimitations: ['CAMS regional atmospheric grid (~11 km).'],
    staleDataWarnings: [],
    stationDetails: null,
    currentPollutants: pollutants,
    cpcb: computeCpcbAqi(pollutants),
    weather: {
      temperatureC: 16,
      humidityPct: 78,
      windSpeedKmh: 3.4,
      apparentTempC: 15,
    },
    hourlyForecast: Array.from({ length: 6 }, (_, idx) => ({
      timeIso: `2026-11-27T${String(idx + 8).padStart(2, '0')}:00`,
      hourLabel: `${idx + 8}:00`,
      pm25: pm25 !== null ? pm25 - idx * 5 : null,
      pm10: 140 - idx * 6,
      no2: 38,
      o3: 32,
      so2: 12,
      coUgM3: 620,
      estimatedAqi: pm25 !== null ? 215 - idx * 12 : null,
      dominantPollutant: pm25 !== null ? 'pm25' : null,
      category: pm25 !== null ? 'Poor' : 'Insufficient Data',
      temperatureC: 14 + idx * 2,
      humidityPct: 76 - idx * 3,
      windSpeedKmh: 3.4 + idx * 0.6,
    })),
    cacheStatus: 'miss',
  };
}

function renderTab(tab: NavTabId, snapshot: AirQualitySnapshot = buildRenderSnapshot()) {
  return render(
    <AppProvider
      initialSnapshot={snapshot}
      initialLocation={snapshot.location}
      initialTab={tab}
      skipInitialFetch
    >
      <AppShell />
    </AppProvider>,
  );
}

describe('Tier 3 — Component Rendering & Accessibility Compliance', () => {
  it('renders semantic landmarks, skip-to-content link, ARIA live region, SVG chart alternatives, and StagnationCard on Dashboard', () => {
    renderTab('dashboard');

    const skipLink = screen.getByRole('link', { name: /skip to main content/i });
    expect(skipLink).toHaveAttribute('href', '#main-content');

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /primary sections/i })).toBeInTheDocument();
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main-content');

    const liveRegion = screen.getByRole('status');
    expect(liveRegion).toHaveAttribute('aria-live', 'polite');

    // Color-independent CPCB category & numeric AQI
    expect(screen.getAllByText(/CPCB Breakpoints/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/Poor/i).length).toBeGreaterThan(0);

    // Accessible SVG chart + screen-reader text table alternative
    const svgChart = screen.getByRole('img', {
      name: /24-Hour PM2\.5 and Indicative CPCB AQI Trajectory/i,
    });
    expect(svgChart).toBeInTheDocument();
    expect(screen.getByText(/24-hour air quality forecast values/i)).toBeInTheDocument();

    // Atmospheric stagnation card & provenance transparency
    expect(
      screen.getByRole('heading', { name: /Atmospheric Stagnation/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Data Source & Methodology Transparency/i }),
    ).toBeInTheDocument();
  });

  it('renders all six module views with accessible form labels and no fabricated missing PM2.5 scenarios', () => {
    const missingPmSnapshot = buildRenderSnapshot(null);

    // Daily Planner
    const { unmount: u1 } = renderTab('planner', missingPmSnapshot);
    expect(screen.getByLabelText(/Primary Commute Mode/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Advisory Language/i)).toBeInTheDocument();
    u1();

    // Indoor Air (must show unavailable scenario when outdoor PM2.5 is null)
    const { unmount: u2 } = renderTab('indoor', missingPmSnapshot);
    expect(screen.getByLabelText(/Length \(ft\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Deterministic CADR Sizing/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Outdoor PM2\.5 is unavailable for this location/i),
    ).toBeInTheDocument();
    u2();

    // Commute
    const { unmount: u3 } = renderTab('commute', missingPmSnapshot);
    const table = screen.getByRole('table');
    expect(within(table).getAllByText(/Ambient PM2\.5 missing/i).length).toBeGreaterThan(0);
    u3();

    // What-If Simulator
    const { unmount: u4 } = renderTab('simulator');
    expect(screen.getByLabelText(/Current \(Baseline\) Mode/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Alternative \(Target\) Mode/i)).toBeInTheDocument();
    u4();

    // Community Hub
    renderTab('community');
    expect(screen.getByLabelText(/Add custom household pledge/i)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Neighbourhood Pollution Report Template/i }),
    ).toBeInTheDocument();
  });
});
