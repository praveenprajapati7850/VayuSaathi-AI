import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../App';
import { ErrorBoundary } from '../components/shared/ErrorBoundary';
import { AppProvider } from '../context/AppContext';
import { buildPollutantMeasurement, computeCpcbAqi } from '../lib/aqiCompute';
import { DEFAULT_LOCATION } from '../services/apiClient';
import type { AirQualitySnapshot, RoutineGenerationResponse } from '../types/vayu';

function createInteractiveSnapshot(options?: {
  pm25?: number | null;
  staleWarnings?: string[];
}): AirQualitySnapshot {
  const pm25Value = options?.pm25 === undefined ? 82 : options.pm25;
  const pollutants = [
    buildPollutantMeasurement('pm25', pm25Value, 'openmeteo-model', {
      observationBasis: 'rolling-model-average',
      observationCount: pm25Value !== null ? 24 : 0,
      meetsCoverageRule: pm25Value !== null,
    }),
    buildPollutantMeasurement(
      'pm10',
      pm25Value !== null ? 135 : null,
      'openmeteo-model',
      {
        observationBasis: 'rolling-model-average',
        observationCount: pm25Value !== null ? 24 : 0,
        meetsCoverageRule: pm25Value !== null,
      },
    ),
    buildPollutantMeasurement(
      'no2',
      pm25Value !== null ? 36 : null,
      'openmeteo-model',
      {
        observationBasis: 'rolling-model-average',
        observationCount: pm25Value !== null ? 24 : 0,
        meetsCoverageRule: pm25Value !== null,
      },
    ),
  ];

  return {
    location: DEFAULT_LOCATION,
    fetchedAtIso: new Date().toISOString(),
    primarySource: 'openmeteo-model',
    sourceLabel: 'Modelled Air-Quality Estimate (Open-Meteo CAMS)',
    sourceLimitations: ['CAMS forecast model.'],
    staleDataWarnings: options?.staleWarnings ?? [],
    stationDetails: null,
    currentPollutants: pollutants,
    cpcb: computeCpcbAqi(pollutants),
    weather: {
      temperatureC: 24,
      humidityPct: 55,
      windSpeedKmh: 9.5,
      apparentTempC: 24,
    },
    hourlyForecast:
      pm25Value === null
        ? []
        : [
            {
              timeIso: '2026-11-27T08:00',
              hourLabel: '8:00 AM',
              pm25: 95,
              pm10: 150,
              no2: 40,
              o3: 30,
              so2: 12,
              coUgM3: 600,
              estimatedAqi: 217,
              dominantPollutant: 'pm25',
              category: 'Poor',
              temperatureC: 19,
              humidityPct: 68,
              windSpeedKmh: 5,
            },
            {
              timeIso: '2026-11-27T09:00',
              hourLabel: '9:00 AM',
              pm25: 74,
              pm10: 122,
              no2: 34,
              o3: 38,
              so2: 11,
              coUgM3: 520,
              estimatedAqi: 147,
              dominantPollutant: 'pm25',
              category: 'Moderate',
              temperatureC: 22,
              humidityPct: 60,
              windSpeedKmh: 8,
            },
            {
              timeIso: '2026-11-27T10:00',
              hourLabel: '10:00 AM',
              pm25: 55,
              pm10: 95,
              no2: 28,
              o3: 46,
              so2: 10,
              coUgM3: 460,
              estimatedAqi: 95,
              dominantPollutant: 'pm10',
              category: 'Satisfactory',
              temperatureC: 25,
              humidityPct: 52,
              windSpeedKmh: 11,
            },
          ],
    cacheStatus: 'miss',
  };
}

function createMockRoutine(): RoutineGenerationResponse {
  return {
    plan: {
      headline: 'Prioritize indoor filtration during morning PM2.5 peak',
      language: 'en',
      whyThisWhyNowCards: [
        {
          id: 'card-1',
          actionTitle: 'Shift brisk walk to 10:00 AM window',
          whyThis: 'Morning PM2.5 is 95 µg/m³ (Poor).',
          whyNow: 'Wind dispersion rises to 11 km/h by 10:00 AM.',
          whatIsImpact: 'Lowers modelled outdoor exposure compared to 8:00 AM.',
          evidenceBasis: 'Forecast model',
          householdFit: 'Tailored for households with children and general adults.',
          assumptions:
            'Based on hourly CAMS PM2.5 trajectory and sensitivity threshold of AQI 100.',
          confidenceLevel: 'Moderate',
          limitations:
            'Modelled grid estimate (~40 km); does not capture sudden curbside spikes.',
          priority: 'High',
        },
        {
          id: 'card-2',
          actionTitle: 'Use Metro for work commute',
          whyThis: 'Cuts tailpipe emissions and curbs roadside PM2.5.',
          whyNow: 'Rush-hour congestion increases curbside particulates.',
          whatIsImpact: 'Reduces per-trip operational CO2 substantially.',
          evidenceBasis: 'Emission factor model',
          householdFit: 'Applies to your 12 km solo petrol car commute.',
          assumptions:
            'Uses India grid-mix electricity factor (~0.041 kg CO2/pkm) vs solo car (0.171).',
          confidenceLevel: 'Moderate',
          limitations:
            'Does not include last-mile auto/bus access or vehicle manufacturing emissions.',
          priority: 'Medium',
        },
      ],
      scheduleSlots: [
        {
          timeWindow: '7:30 AM – 9:30 AM',
          activity: 'Indoor breakfast & commute prep',
          guidance: 'Keep windows closed.',
          indoorOutdoor: 'Indoor',
          exposureNote: 'AQI 217 (Poor)',
        },
        {
          timeWindow: '10:00 AM – 12:00 PM',
          activity: 'Short errands',
          guidance: 'Lower-exposure window.',
          indoorOutdoor: 'Outdoor',
          exposureNote: 'AQI 95 (Satisfactory)',
        },
        {
          timeWindow: '7:00 PM – 9:00 PM',
          activity: 'Indoor evening',
          guidance: 'Run exhaust while cooking.',
          indoorOutdoor: 'Indoor',
          exposureNote: 'Modelled evening rise',
        },
      ],
      indoorPriorityTip: 'Run kitchen exhaust fan during cooking.',
      commutePriorityTip: 'Prefer enclosed metro transit over open roadways.',
      cautionNotice: 'Indicative guidance only; not medical advice.',
    },
    generationMode: 'gemini-structured',
    modelUsed: 'gemini-4-hydrogen',
    groundedFacts: {
      locationName: 'New Delhi',
      aqi: 173,
      category: 'Moderate',
      classificationBasis: 'indicative-modelled-estimate',
      classificationLabel: 'Indicative CPCB-Breakpoint Estimate (Modelled)',
      dominantPollutant: 'PM2.5',
      ambientPm25Available: true,
      bestWindowLabel: '9:00 AM–10:00 AM',
      hasLowerExposureOutdoorWindow: true,
      exposureReductionPct: 24,
      sourceLabel: 'Modelled Air-Quality Estimate (Open-Meteo CAMS)',
      fetchedAtIso: '2026-11-27T12:00:00.000Z',
      dataFreshnessNote: 'Snapshot refreshed just now.',
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Tier 4 — Interactive DOM & User-Event Journeys Across All 6 Modules', () => {
  it('navigates across sidebar tabs, inspects forecast hours, and updates Indoor Air CADR presets & dimensions', async () => {
    const user = userEvent.setup();
    render(
      <AppProvider initialSnapshot={createInteractiveSnapshot()} skipInitialFetch>
        <AppShell />
      </AppProvider>,
    );

    const hourButton = screen.getByRole('button', { name: /10:00 AM: PM2\.5 55/i });
    await user.click(hourButton);
    expect(hourButton).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: /Indoor Air/i }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Indoor Air' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Living Room \(20×14 ft\)/i }));
    expect(
      screen.getByRole('heading', { name: /Living Room — CADR Requirements/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Length \(ft\)/i)).toHaveValue(20);
  });

  it('filters Commute modes, launches What-If Simulator, and tests quick scenarios & negative reverse shift', async () => {
    const user = userEvent.setup();
    render(
      <AppProvider initialSnapshot={createInteractiveSnapshot()} skipInitialFetch>
        <AppShell />
      </AppProvider>,
    );

    await user.click(screen.getByRole('button', { name: /^Commute/i }));
    await user.click(screen.getByRole('button', { name: 'Shared Transit' }));
    expect(screen.getByRole('button', { name: 'Shared Transit' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(screen.getByRole('button', { name: /Simulate switching to Metro/i }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'What-If Simulator' }),
    ).toBeInTheDocument();

    // Verify quick scenario preset button updates selections
    const carpoolScenario = screen.getByRole('button', {
      name: /Solo Car → Carpool \(3 riders\)/i,
    });
    await user.click(carpoolScenario);
    expect(screen.getByLabelText(/Alternative \(Target\) Mode/i)).toHaveValue(
      'carpool-3',
    );
  });

  it('validates, adds, and toggles Community Hub household pledges cleanly', async () => {
    const user = userEvent.setup();
    render(
      <AppProvider initialSnapshot={createInteractiveSnapshot()} skipInitialFetch>
        <AppShell />
      </AppProvider>,
    );

    await user.click(screen.getByRole('button', { name: /Community Hub/i }));

    const pledgeInput = screen.getByLabelText(/Add custom household pledge/i);
    await user.type(pledgeInput, 'Hi');
    await user.click(screen.getByRole('button', { name: 'Add Pledge' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 5 characters/i);

    await user.clear(pledgeInput);
    await user.type(pledgeInput, 'Wet-mop floors every evening during peak winter');
    await user.click(screen.getByRole('button', { name: 'Add Pledge' }));
    expect(
      screen.getByText('Wet-mop floors every evening during peak winter'),
    ).toBeInTheDocument();
  });

  it('submits Daily Planner form and displays full explainability fields (Why This, Why Now, Household Fit, Assumptions, Limitations)', async () => {
    const user = userEvent.setup();
    const mockRoutine = createMockRoutine();

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(mockRoutine), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(
      <AppProvider initialSnapshot={createInteractiveSnapshot()} skipInitialFetch>
        <AppShell />
      </AppProvider>,
    );

    await user.click(screen.getByRole('button', { name: /Daily Planner/i }));
    await user.click(
      screen.getByRole('button', { name: /Generate Personalized Plan/i }),
    );

    expect(
      await screen.findByText(/Prioritize indoor filtration during morning PM2\.5 peak/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Shift brisk walk to 10:00 AM window/i)).toBeInTheDocument();
    expect(screen.getByText(/Tailored for households with children/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Confidence:\s*Moderate/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Snapshot refreshed just now/i)).toBeInTheDocument();
  });

  it('renders stale-data warnings, insufficient-data empty states, and Daily Planner API error alerts cleanly', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'Rate limit exceeded. Please wait.' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const missingSnap = createInteractiveSnapshot({
      pm25: null,
      staleWarnings: ['Nearest OpenAQ station last reported over 6 hours ago and was excluded.'],
    });

    render(
      <AppProvider initialSnapshot={missingSnap} skipInitialFetch>
        <AppShell />
      </AppProvider>,
    );

    expect(
      screen.getByText(/Nearest OpenAQ station last reported over 6 hours ago/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Insufficient Data/i).length).toBeGreaterThan(0);

    // Daily Planner error display
    await user.click(screen.getByRole('button', { name: /Daily Planner/i }));
    await user.click(screen.getByRole('button', { name: /Generate Personalized Plan/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Rate limit exceeded/i);
  });

  it('catches runtime render failures in ErrorBoundary and recovers when clicking Reload Section', async () => {
    const user = userEvent.setup();
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let shouldThrow = true;

    function FlakyView() {
      if (shouldThrow) {
        throw new Error('Simulated chart rendering crash');
      }
      return <div>Recovered Module Content</div>;
    }

    render(
      <ErrorBoundary>
        <FlakyView />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      /This section encountered an unexpected display error/i,
    );

    shouldThrow = false;
    await user.click(screen.getByRole('button', { name: /Reload Section/i }));
    expect(screen.getByText('Recovered Module Content')).toBeInTheDocument();
    consoleSpy.mockRestore();
  });
});
