import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CommunityHubView } from '../../src/features/community';
import { CommuteView } from '../../src/features/commute';
import { DashboardView } from '../../src/features/dashboard';
import { IndoorAirView } from '../../src/features/indoor-air';
import { DailyPlannerView } from '../../src/features/routine';
import { WhatIfSimulatorView } from '../../src/features/what-if';
import { buildAirQualitySnapshot, buildRoutineResponse } from '../../src/test/builders';
import { renderWithProviders } from '../../src/test/test-utils';

describe('All 6 Feature Views — Interactive Flows & WCAG jest-axe Zero-Violation Audits', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('DashboardView: renders CPCB hero, hour stepper buttons, data table toggle, empty states, and passes axe', async () => {
    const user = userEvent.setup();
    const { container } = renderWithProviders(<DashboardView />);

    expect(screen.getAllByText('315').length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: /24-Hour PM2.5/i })).toBeInTheDocument();

    // Hour stepper controls on ForecastChartSvg
    await user.click(screen.getByRole('button', { name: /Inspect next forecast hour/i }));
    await user.click(
      screen.getByRole('button', { name: /Inspect previous forecast hour/i }),
    );

    // Toggle accessible HTML forecast data table
    await user.click(screen.getByRole('button', { name: /Show Data Table/i }));
    expect(screen.getByRole('button', { name: /Hide Data Table/i })).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();

    // Snapshot with empty hourly forecast & missing snapshot state
    const emptyForecastSnap = buildAirQualitySnapshot({ hourlyForecast: [] });
    renderWithProviders(<DashboardView />, {
      providerProps: { initialSnapshot: emptyForecastSnap, skipInitialFetch: true },
    });
    expect(screen.getByText(/No hourly forecast points/i)).toBeInTheDocument();
  });

  it('DailyPlannerView: updates household profile, generates routine plan, displays cards & schedule, and passes axe', async () => {
    const user = userEvent.setup();
    const routine = buildRoutineResponse();
    const card0 = routine.plan.whyThisWhyNowCards[0];
    const slot0 = routine.plan.scheduleSlots[0];
    if (card0) {
      routine.plan.whyThisWhyNowCards.push({
        ...card0,
        id: 'card-2',
        priority: 'Medium',
      });
    }
    if (slot0) {
      routine.plan.scheduleSlots.push(
        { ...slot0, timeWindow: '17:00 – 19:00', indoorOutdoor: 'Transit' },
        { ...slot0, timeWindow: '20:00 – 22:00', indoorOutdoor: 'Indoor' },
      );
    }

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(routine), { status: 200 }),
    );

    const { container } = renderWithProviders(<DailyPlannerView />);

    await user.click(screen.getByLabelText(/Children/i));
    await user.selectOptions(screen.getByLabelText(/Advisory Language/i), 'hi');
    await user.selectOptions(screen.getByLabelText(/Primary Cooking Fuel/i), 'induction');
    await user.selectOptions(screen.getByLabelText(/Preferred Outdoor Slot/i), 'midday');
    await user.click(screen.getByLabelText(/HEPA air purifier at home/i));
    await user.click(screen.getByRole('button', { name: /Generate Personalized Plan/i }));

    await waitFor(() => {
      expect(screen.getByText(/Shift outdoor movement/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Why This, Why Now\?/i)).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('IndoorAirView: adjusts room dimensions, presets, cooking fuel, ventilation, handles missing PM2.5, and passes axe', async () => {
    const user = userEvent.setup();
    const { container } = renderWithProviders(<IndoorAirView />);

    await user.click(screen.getByRole('button', { name: /Master Bedroom/i }));
    const lengthInput = screen.getByLabelText(/Length \(ft\)/i);
    await user.clear(lengthInput);
    await user.type(lengthInput, '18');

    await user.selectOptions(
      screen.getByLabelText(/Household Cooking Source/i),
      'biomass-kerosene',
    );
    await user.selectOptions(
      screen.getByLabelText(/Typical Ventilation Habit/i),
      'cross-ventilation',
    );

    expect(screen.getByText(/Room Dimensions & Sources/i)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    // Missing ambient PM2.5 gracefully shows unavailable note instead of fabricated fallback
    const noPmSnap = buildAirQualitySnapshot({ currentPollutants: [] });
    renderWithProviders(<IndoorAirView />, {
      providerProps: { initialSnapshot: noPmSnap, skipInitialFetch: true },
    });
    expect(screen.getAllByText(/unavailable/i).length).toBeGreaterThan(0);
  });

  it('CommuteView & WhatIfSimulatorView: filter modes, simulate shifts, use presets, and pass axe', async () => {
    const user = userEvent.setup();
    const { container: commuteContainer } = renderWithProviders(<CommuteView />);

    await user.click(screen.getByRole('button', { name: 'Shared Transit' }));
    expect(screen.getByText(/Metro/i)).toBeInTheDocument();

    const simulateButtons = screen.getAllByRole('button', { name: /Simulate/i });
    const firstSimBtn = simulateButtons[0];
    expect(firstSimBtn).toBeDefined();
    if (firstSimBtn) await user.click(firstSimBtn);
    expect(await axe(commuteContainer)).toHaveNoViolations();

    const { container: simContainer } = renderWithProviders(<WhatIfSimulatorView />);
    await user.selectOptions(
      screen.getByLabelText(/Current \(Baseline\) Mode/i),
      'auto-rickshaw',
    );
    await user.selectOptions(
      screen.getByLabelText(/Alternative \(Target\) Mode/i),
      'metro-rail',
    );
    await user.click(screen.getByRole('button', { name: /Solo Car → Carpool/i }));

    expect(screen.getByText(/What-If Lifestyle Shift Scenario/i)).toBeInTheDocument();
    expect(await axe(simContainer)).toHaveNoViolations();
  });

  it('CommunityHubView: toggles pledges, validates/creates custom pledge, updates report draft, and passes axe', async () => {
    const user = userEvent.setup();
    const { container } = renderWithProviders(<CommunityHubView />);

    // Toggle first pledge checkbox
    const checkboxes = screen.getAllByRole('checkbox');
    const firstCheckbox = checkboxes[0];
    expect(firstCheckbox).toBeDefined();
    if (firstCheckbox) await user.click(firstCheckbox);

    // Validate too-short pledge error then add valid custom pledge
    await user.click(screen.getByRole('button', { name: /Add Pledge/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 5 characters/i);

    const pledgeInput = screen.getByLabelText(/Add custom household pledge/i);
    await user.type(pledgeInput, 'Seal bedroom window gaps before winter smog');
    await user.selectOptions(screen.getByLabelText(/Pledge category/i), 'Indoor Air');
    await user.click(screen.getByRole('button', { name: /Add Pledge/i }));
    expect(screen.getByText(/Seal bedroom window gaps/i)).toBeInTheDocument();

    // Update civic incident reporting draft
    await user.selectOptions(
      screen.getByLabelText(/Incident Type/i),
      'Uncovered construction dust',
    );
    await user.type(
      screen.getByLabelText(/Observation Details/i),
      'Unpaved site near Sector 14',
    );
    expect(
      screen.getByRole('button', { name: /Copy Report Template/i }),
    ).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });
});
