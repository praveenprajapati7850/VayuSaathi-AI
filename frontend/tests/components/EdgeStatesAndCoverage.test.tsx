import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { useCurrentPm25 } from '../../src/context/selectors';
import { CommunityHubView } from '../../src/features/community';
import { CommuteView } from '../../src/features/commute';
import { DashboardView } from '../../src/features/dashboard';
import { IndoorAirView } from '../../src/features/indoor-air';
import { DailyPlannerView } from '../../src/features/routine';
import { WhatIfSimulatorView } from '../../src/features/what-if';
import { useAccessibleDialog } from '../../src/hooks/useAccessibleDialog';
import { useCommuteComparison } from '../../src/hooks/useExposureComparison';
import { buildAirQualitySnapshot, buildRoutineResponse } from '../../src/test/builders';
import { renderWithProviders } from '../../src/test/test-utils';

function buildDegradedNullSnapshot() {
  const base = buildAirQualitySnapshot();
  return {
    ...base,
    fetchedAtIso: '2020-01-01T00:00:00.000Z',
    staleDataWarnings: ['Nearest sensor reported >6h ago and was excluded.'],
    stationDetails: {
      provider: 'OpenAQ v3',
      stationName: 'Mandir Marg',
      distanceKm: 2.3,
      lastUpdatedIso: '2020-01-01T00:00:00.000Z',
      isStale: true,
    },
    weather: {
      temperatureC: null,
      humidityPct: null,
      windSpeedKmh: null,
      apparentTempC: null,
    },
    cpcb: {
      ...base.cpcb,
      aqi: null,
      category: 'Insufficient Data' as const,
      dominantPollutant: null,
      dominantLabel: null,
      severeScaleNote: 'Concentrations exceeded CPCB 500 ceiling.',
      meetsCpcbMinimumRule: false,
    },
    currentPollutants: [
      {
        key: 'pm25' as const,
        label: 'PM2.5',
        unit: 'µg/m³' as const,
        value: null,
        source: 'openmeteo-model' as const,
        observationBasis: 'instantaneous-snapshot' as const,
        cpcbRequiredAveragingPeriod: '24h' as const,
        meetsCoverageRule: false,
        isStale: true,
      },
    ],
    hourlyForecast: [
      {
        timeIso: '2026-11-28T06:00:00.000Z',
        hourLabel: '06:00',
        pm25: null,
        pm10: null,
        no2: null,
        so2: null,
        o3: null,
        coUgM3: null,
        estimatedAqi: null,
        dominantPollutant: null,
        category: 'Insufficient Data' as const,
        windSpeedKmh: null,
        temperatureC: null,
        humidityPct: null,
      },
    ],
  };
}

describe('Comprehensive UI Edge States, Navigation, Forms & Null-Data Resilience', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('navigates every SidebarNav tab, opens LocationSelectorModal with remote results and empty query', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/locations/search')) {
        if (url.includes('zzznomatch')) {
          return new Response(JSON.stringify({ results: [], presets: [] }), {
            status: 200,
          });
        }
        return new Response(
          JSON.stringify({
            results: [
              {
                id: 'jaipur-in',
                name: 'Jaipur',
                region: 'Rajasthan',
                country: 'India',
                lat: 26.9124,
                lon: 75.7873,
              },
            ],
            presets: [
              {
                id: 'jaipur-in',
                name: 'Jaipur',
                region: '',
                country: 'India',
                lat: 26.9124,
                lon: 75.7873,
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify(buildAirQualitySnapshot()), { status: 200 });
    });

    render(<App />);
    expect(
      (await screen.findAllByText(/Indicative CPCB-Breakpoint Estimate/i)).length,
    ).toBeGreaterThan(0);

    // Click through all 6 desktop sidebar buttons so AppRouter & SidebarNav execute every route branch
    const clickFirstNav = async (label: RegExp) => {
      const btn = screen.getAllByRole('button', { name: label })[0];
      if (btn) await user.click(btn);
    };
    await clickFirstNav(/Daily Planner/i);
    await clickFirstNav(/Indoor Air/i);
    await clickFirstNav(/Commute/i);
    await clickFirstNav(/What-If Simulator/i);
    await clickFirstNav(/Community Hub/i);
    await clickFirstNav(/Air Quality/i);

    // Location modal: remote search result + no-match state + close button
    await user.click(screen.getByRole('button', { name: /Change location/i }));
    const searchInput = screen.getByLabelText(/Search city name/i);
    await user.type(searchInput, 'Jaipur');
    expect(await screen.findByRole('button', { name: /Jaipur/i })).toBeInTheDocument();

    await user.clear(searchInput);
    await user.type(searchInput, 'zzznomatch');
    expect(await screen.findByText(/No matching cities found/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Close location selector/i }));
  });

  it('covers Dashboard loading, error retry/switch-city, stale/null snapshot, SVG bar click, and routine CTA', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network down'));

    // 1. Error state with Retry & Switch City buttons
    renderWithProviders(<DashboardView />, {
      providerProps: { initialSnapshot: null, skipInitialFetch: false },
    });
    expect(
      await screen.findByText(/Unable to load air-quality forecast/i),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Retry Data Fetch/i }));
    await user.click(screen.getByRole('button', { name: /Switch City/i }));

    // 2. Degraded stale/null snapshot (null AQI, null weather, stale OpenAQ station, severeScaleNote, null hourly)
    const { container } = renderWithProviders(<DashboardView />, {
      providerProps: {
        initialSnapshot: buildDegradedNullSnapshot(),
        skipInitialFetch: true,
      },
    });
    expect(
      screen.getByText(/Concentrations exceeded CPCB 500 ceiling/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Mandir Marg/i)).toBeInTheDocument();

    // Click SVG bar directly & hour selector button & Build Personalized Routine CTA
    const rect = container.querySelector('svg rect');
    if (rect) fireEvent.click(rect);
    await user.click(screen.getByRole('button', { name: /Show Data Table/i }));
    await user.click(screen.getByRole('button', { name: /Build Personalized Routine/i }));
  });

  it('exercises IndoorAirView width/height/roomName/CADR adequacy, CommuteView distance/null-PM2.5, WhatIf negative & equal modes', async () => {
    const user = userEvent.setup();
    const noPmSnap = buildAirQualitySnapshot({ currentPollutants: [] });

    // IndoorAir: edit room label, width, height, and CADR (adequate & undersized)
    renderWithProviders(<IndoorAirView />);
    const roomName = screen.getByLabelText(/Room Label/i);
    await user.clear(roomName);
    await user.type(roomName, 'Kids Study');

    fireEvent.change(screen.getByLabelText(/Width \(ft\)/i), { target: { value: '14' } });
    fireEvent.change(screen.getByLabelText(/Ceiling \(ft\)/i), {
      target: { value: '10' },
    });

    const cadr = screen.getByLabelText(/Existing Purifier Rated CADR/i);
    fireEvent.change(cadr, { target: { value: '80' } });
    expect(screen.getByText(/Undersized/i)).toBeInTheDocument();

    fireEvent.change(cadr, { target: { value: '600' } });
    expect(screen.getByText(/Adequate/i)).toBeInTheDocument();

    // CommuteView: change distance input & render with missing PM2.5
    renderWithProviders(<CommuteView />, {
      providerProps: { initialSnapshot: noPmSnap, skipInitialFetch: true },
    });
    const dist = screen.getByLabelText(/One-Way Trip Distance/i);
    await user.clear(dist);
    await user.type(dist, '20');
    expect(screen.getAllByText(/Unavailable/i).length).toBeGreaterThan(0);

    // WhatIfSimulatorView: distance, trips, Solo Car -> Metro preset, reverse direction (higher CO2), and missing PM2.5
    renderWithProviders(<WhatIfSimulatorView />, {
      providerProps: { initialSnapshot: noPmSnap, skipInitialFetch: true },
    });
    const simDist = screen.getByLabelText(/One-Way Distance/i);
    await user.clear(simDist);
    await user.type(simDist, '18');

    const simTrips = screen.getByLabelText(/One-Way Trips \/ Week/i);
    await user.clear(simTrips);
    await user.type(simTrips, '12');

    await user.click(screen.getByRole('button', { name: /Solo Car → Metro/i }));
    // Reverse direction (metro -> solo petrol car) exercises emission increase branch
    await user.selectOptions(
      screen.getByLabelText(/Current \(Baseline\) Mode/i),
      'metro-rail',
    );
    await user.selectOptions(
      screen.getByLabelText(/Alternative \(Target\) Mode/i),
      'solo-petrol-car',
    );
    expect(screen.getByText(/What-If Lifestyle Shift Scenario/i)).toBeInTheDocument();
  });

  it('exercises DailyPlannerView commute/distance/notes/gemini-mode/error-banner, CommunityHubView null snapshot, dialog Escape/empty, and selectors', async () => {
    const user = userEvent.setup();
    const geminiResp = buildRoutineResponse({
      generationMode: 'gemini-structured',
      modelUsed: 'gemini-2.5-flash',
      fallbackReason: undefined,
    });
    const baseCard = geminiResp.plan.whyThisWhyNowCards[0];
    const baseSlot = geminiResp.plan.scheduleSlots[0];
    expect(baseCard).toBeDefined();
    expect(baseSlot).toBeDefined();
    if (baseCard) {
      geminiResp.plan.whyThisWhyNowCards.push(
        { ...baseCard, id: 'c2', priority: 'Medium' },
        { ...baseCard, id: 'c3', priority: 'Low' },
      );
    }
    if (baseSlot) {
      geminiResp.plan.scheduleSlots.push(
        { ...baseSlot, timeWindow: '17:00 – 19:00', indoorOutdoor: 'Transit' },
        { ...baseSlot, timeWindow: '20:00 – 22:00', indoorOutdoor: 'Indoor' },
      );
    }

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify(geminiResp), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Planner timeout' }), { status: 504 }),
      );

    renderWithProviders(<DailyPlannerView />);
    await user.selectOptions(screen.getByLabelText(/Primary Commute Mode/i), 'city-bus');
    fireEvent.change(screen.getByLabelText(/One-Way Distance/i), {
      target: { value: '15' },
    });

    const notesInput = screen.getByLabelText(/Optional Routine Context/i);
    await user.type(notesInput, 'Morning walk at 7 AM');

    await user.click(screen.getByRole('button', { name: /Generate Personalized Plan/i }));
    expect(await screen.findByText(/Shift outdoor movement/i)).toBeInTheDocument();

    // Trigger error banner branch
    await user.click(screen.getByRole('button', { name: /Generate Personalized Plan/i }));
    expect(await screen.findByText(/Planner timeout/i)).toBeInTheDocument();

    // CommunityHubView with null snapshot + locality edit
    renderWithProviders(<CommunityHubView />, {
      providerProps: { initialSnapshot: null, skipInitialFetch: true },
    });
    await user.type(screen.getByLabelText(/Locality \/ Landmark/i), 'Dwarka Sector 12');
    expect(screen.getByText(/Load a location snapshot/i)).toBeInTheDocument();

    // Empty-focusables dialog + Escape key + non-finite clamp + null PM2.5 selector
    const onClose = vi.fn();
    function EmptyDialogProbe() {
      const { dialogRef } = useAccessibleDialog({ isOpen: true, onClose });
      const pm25 = useCurrentPm25();
      const { safeDistanceKm } = useCommuteComparison(Number.NaN, null);
      return (
        <dialog ref={dialogRef} tabIndex={-1}>
          <span>{pm25 === null ? 'no-pm25' : pm25}</span>
          <span>{safeDistanceKm}</span>
        </dialog>
      );
    }
    const { container } = renderWithProviders(<EmptyDialogProbe />, {
      providerProps: {
        initialSnapshot: buildDegradedNullSnapshot(),
        skipInitialFetch: true,
      },
    });
    const dlg = container.querySelector('dialog');
    expect(dlg).not.toBeNull();
    if (dlg) {
      fireEvent.keyDown(dlg, { key: 'Tab' });
      fireEvent.keyDown(dlg, { key: 'Escape' });
    }
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByText('no-pm25')).toBeInTheDocument();
  });

  it('covers remaining UI branches: CopyButton primary/repeat, Sidebar brand, TopBar empty region, fallback routine & empty numeric fallbacks', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    // 1. CopyButton primary + repeated click clearing timer
    const { CopyButton } = await import('../../src/components/CopyButton');
    const { TopBar } = await import('../../src/components/layout/TopBar');
    const { RoutinePlanOutput } =
      await import('../../src/features/routine/components/RoutinePlanOutput');
    const { SidebarNav } = await import('../../src/components/layout/SidebarNav');

    const onSelectTab = vi.fn();
    const onOpenMobile = vi.fn();
    const onOpenLoc = vi.fn();
    const onRefresh = vi.fn();

    render(
      <div>
        <CopyButton text="abc" label="Copy P" copiedLabel="Copied P" variant="primary" />
        <SidebarNav activeTab="commute" onSelectTab={onSelectTab} />
        <TopBar
          activeLabel="Air Quality"
          location={{
            id: 'custom',
            name: 'CustomTown',
            region: '',
            country: 'India',
            lat: 20,
            lon: 78,
          }}
          loading={true}
          onOpenMobileMenu={onOpenMobile}
          onOpenLocationModal={onOpenLoc}
          onRefresh={onRefresh}
        />
        <RoutinePlanOutput
          result={buildRoutineResponse({
            generationMode: 'deterministic-fallback',
            modelUsed: null,
            fallbackReason: 'Fallback active',
            groundedFacts: {
              ...buildRoutineResponse().groundedFacts,
              aqi: null,
              dominantPollutant: null,
              bestWindowLabel: null,
              hasLowerExposureOutdoorWindow: false,
              exposureReductionPct: null,
            },
          })}
        />
      </div>,
    );

    const primaryCopy = screen.getByRole('button', { name: /Copy P/i });
    await user.click(primaryCopy);
    await user.click(screen.getByRole('button', { name: /Copied P/i }));
    await user.click(screen.getByRole('link', { name: /VayuSaathi AI/i }));
    expect(onSelectTab).toHaveBeenCalledWith('dashboard');

    // 2. DashboardView with fresh non-stale OpenAQ station (distanceKm null) + hour button click
    const freshStationSnap = buildAirQualitySnapshot({
      primarySource: 'blended-station-model',
      stationDetails: {
        provider: 'OpenAQ v3',
        stationName: 'Civil Lines',
        distanceKm: null,
        lastUpdatedIso: null,
        isStale: false,
      },
      currentPollutants: [
        {
          key: 'pm25',
          label: 'PM2.5',
          unit: 'µg/m³',
          value: 95,
          source: 'openaq-station',
          stationName: 'Civil Lines',
          observationBasis: 'instantaneous-snapshot',
          cpcbRequiredAveragingPeriod: '24h',
          observationCount: 12,
          expectedObservationCount: 24,
          meetsCoverageRule: false,
          isStale: false,
        },
        {
          key: 'o3',
          label: 'O₃',
          unit: 'µg/m³',
          value: 44,
          source: 'openmeteo-model',
          observationBasis: 'rolling-model-average',
          cpcbRequiredAveragingPeriod: '8h',
          meetsCoverageRule: true,
          isStale: false,
        },
      ],
    });
    renderWithProviders(<DashboardView />, {
      providerProps: { initialSnapshot: freshStationSnap, skipInitialFetch: true },
    });
    const hourButtons = screen.getAllByRole('button', { name: /PM2\.5/i });
    if (hourButtons[1]) await user.click(hourButtons[1]);

    // 3. Planner toggle sensitivity on and off (including attempting to uncheck last group)
    renderWithProviders(<DailyPlannerView />);
    const generalCb = screen.getByLabelText(/General Adult/i);
    await user.click(generalCb); // blocked because only 1 selected
    const childrenCb = screen.getByLabelText(/Children/i);
    await user.click(childrenCb); // adds children
    await user.click(childrenCb); // removes children

    // 4. IndoorAirView empty numeric fallbacks + null snapshot
    renderWithProviders(<IndoorAirView />, {
      providerProps: { initialSnapshot: null, skipInitialFetch: true },
    });
    fireEvent.change(screen.getByLabelText(/Length \(ft\)/i), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/Width \(ft\)/i), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/Ceiling \(ft\)/i), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/Existing Purifier Rated CADR/i), {
      target: { value: '' },
    });

    // 5. WhatIfSimulatorView null snapshot + equal baseline/target + walking -> metro
    renderWithProviders(<WhatIfSimulatorView />, {
      providerProps: { initialSnapshot: null, skipInitialFetch: true },
    });
    await user.selectOptions(
      screen.getByLabelText(/Current \(Baseline\) Mode/i),
      'walking',
    );
    await user.selectOptions(
      screen.getByLabelText(/Alternative \(Target\) Mode/i),
      'walking',
    );
    await user.selectOptions(
      screen.getByLabelText(/Alternative \(Target\) Mode/i),
      'metro-rail',
    );

    // 6. LocationSelectorModal error banner, RoutinePlanOutput loading state, Commute & Planner null snapshot
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Search offline'));
    const { LocationSelectorModal } =
      await import('../../src/components/layout/LocationSelectorModal');
    render(
      <div>
        <LocationSelectorModal
          isOpen={true}
          currentLocation={{
            id: 'delhi',
            name: 'New Delhi',
            region: 'Delhi NCR',
            country: 'India',
            lat: 28.6139,
            lon: 77.209,
          }}
          onSelect={vi.fn()}
          onClose={vi.fn()}
        />
      </div>,
    );
    expect(await screen.findByText(/Search offline/i)).toBeInTheDocument();

    renderWithProviders(<CommuteView />, {
      providerProps: { initialSnapshot: null, skipInitialFetch: true },
    });
    renderWithProviders(<DailyPlannerView />, {
      providerProps: { initialSnapshot: null, skipInitialFetch: true },
    });

    // 7. useAccessibleDialog cancel event + open->close restoration
    const onDialogClose = vi.fn();
    function ToggleDialog({ open }: { open: boolean }) {
      const { dialogRef } = useAccessibleDialog({ isOpen: open, onClose: onDialogClose });
      return (
        <dialog ref={dialogRef}>
          <button type="button">Inside</button>
        </dialog>
      );
    }
    const { container: dlgContainer, rerender: rerenderDlg } = render(
      <ToggleDialog open={true} />,
    );
    const dlgEl = dlgContainer.querySelector('dialog');
    expect(dlgEl).not.toBeNull();
    dlgEl?.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(onDialogClose).toHaveBeenCalledTimes(1);
    rerenderDlg(<ToggleDialog open={false} />);

    // 8. useAirQualitySnapshot with null AQI announcement
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(buildDegradedNullSnapshot()), { status: 200 }),
    );
    renderWithProviders(<DashboardView />, {
      providerProps: { initialSnapshot: null, skipInitialFetch: false },
    });
    await waitFor(() => {
      expect(screen.getAllByText(/Insufficient Data/i).length).toBeGreaterThan(0);
    });
  });
});
