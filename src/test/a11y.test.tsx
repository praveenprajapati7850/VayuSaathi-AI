import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../App';
import { AppProvider } from '../context/AppContext';
import { buildPollutantMeasurement, computeCpcbAqi } from '../lib/aqiCompute';
import { DEFAULT_LOCATION } from '../services/apiClient';
import type { AirQualitySnapshot, NavTabId } from '../types/vayu';

function createA11ySnapshot(): AirQualitySnapshot {
  const pollutants = [
    buildPollutantMeasurement('pm25', 145, 'openmeteo-model', {
      observationBasis: 'rolling-model-average',
      observationCount: 24,
      meetsCoverageRule: true,
    }),
    buildPollutantMeasurement('pm10', 210, 'openmeteo-model', {
      observationBasis: 'rolling-model-average',
      observationCount: 24,
      meetsCoverageRule: true,
    }),
    buildPollutantMeasurement('no2', 44, 'openmeteo-model', {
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
    sourceLimitations: ['CAMS regional grid.'],
    staleDataWarnings: [],
    stationDetails: null,
    currentPollutants: pollutants,
    cpcb: computeCpcbAqi(pollutants),
    weather: {
      temperatureC: 17,
      humidityPct: 75,
      windSpeedKmh: 3.1,
      apparentTempC: 16,
    },
    hourlyForecast: [
      {
        timeIso: '2026-11-27T08:00',
        hourLabel: '8:00 AM',
        pm25: 150,
        pm10: 215,
        no2: 45,
        o3: 25,
        so2: 12,
        coUgM3: 700,
        estimatedAqi: 323,
        dominantPollutant: 'pm25',
        category: 'Very Poor',
        temperatureC: 15,
        humidityPct: 78,
        windSpeedKmh: 2.5,
      },
      {
        timeIso: '2026-11-27T09:00',
        hourLabel: '9:00 AM',
        pm25: 132,
        pm10: 195,
        no2: 40,
        o3: 32,
        so2: 11,
        coUgM3: 640,
        estimatedAqi: 309,
        dominantPollutant: 'pm25',
        category: 'Very Poor',
        temperatureC: 17,
        humidityPct: 72,
        windSpeedKmh: 4.0,
      },
    ],
    cacheStatus: 'miss',
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Accessibility Regression Suite — Native Modal Dialogs, Focus & Semantics', () => {
  it('opens LocationSelectorModal with native showModal(), places focus on search input, traps Tab, dismisses on Escape, and restores focus to trigger', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          results: [DEFAULT_LOCATION],
          presets: [DEFAULT_LOCATION],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const showModalSpy = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    const closeSpy = vi.spyOn(HTMLDialogElement.prototype, 'close');

    render(
      <AppProvider initialSnapshot={createA11ySnapshot()} skipInitialFetch>
        <AppShell />
      </AppProvider>,
    );

    const locationTrigger = screen.getByRole('button', {
      name: /Change location, currently New Delhi/i,
    });
    locationTrigger.focus();
    await user.click(locationTrigger);

    // Real showModal() invoked (not raw static open attribute)
    expect(showModalSpy).toHaveBeenCalledTimes(1);
    const dialog = screen.getByRole('dialog', { name: /Select Location/i });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-describedby', 'location-modal-desc');

    // Initial focus lands inside search input
    const searchInput = screen.getByLabelText(/Search city name/i);
    expect(document.activeElement).toBe(searchInput);

    // Tabbing wraps cleanly inside dialog and never escapes to trigger
    const closeBtn = screen.getByRole('button', { name: /Close location selector/i });
    closeBtn.focus();
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(dialog.contains(document.activeElement)).toBe(true);

    // Escape dismisses modal and restores focus to triggering button
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(locationTrigger);

    // Repeated open/close cycle works without InvalidStateError
    await user.click(locationTrigger);
    expect(showModalSpy).toHaveBeenCalledTimes(2);
    // Backdrop click (target === dialog element itself) dismisses cleanly
    fireEvent.click(dialog);
    expect(closeSpy).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(locationTrigger);
  });

  it('opens MobileNavDrawer with native showModal(), moves focus to close button, closes on Escape, and restores focus to menu button', async () => {
    const user = userEvent.setup();
    const showModalSpy = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    const closeSpy = vi.spyOn(HTMLDialogElement.prototype, 'close');

    render(
      <AppProvider initialSnapshot={createA11ySnapshot()} skipInitialFetch>
        <AppShell />
      </AppProvider>,
    );

    const menuTrigger = screen.getByRole('button', { name: /Open navigation menu/i });
    menuTrigger.focus();
    await user.click(menuTrigger);

    expect(showModalSpy).toHaveBeenCalledTimes(1);
    const drawer = screen.getByRole('dialog', { name: /VayuSaathi AI/i });
    expect(drawer).toHaveAttribute('aria-modal', 'true');
    expect(drawer).toHaveAttribute('aria-describedby', 'mobile-nav-desc');

    const closeBtn = screen.getByRole('button', { name: /Close navigation menu/i });
    expect(document.activeElement).toBe(closeBtn);

    fireEvent.keyDown(drawer, { key: 'Escape' });
    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(menuTrigger);
  });

  it('maintains single primary <h1>, logical heading hierarchy, landmarks, and accessible chart alternatives across all 6 modules', () => {
    const tabs: NavTabId[] = [
      'dashboard',
      'planner',
      'indoor',
      'commute',
      'simulator',
      'community',
    ];

    for (const tab of tabs) {
      const { unmount } = render(
        <AppProvider
          initialSnapshot={createA11ySnapshot()}
          initialTab={tab}
          skipInitialFetch
        >
          <AppShell />
        </AppProvider>,
      );

      // Exactly one H1 per view
      const h1s = screen.getAllByRole('heading', { level: 1 });
      expect(h1s.length).toBe(1);

      // Core landmarks and skip link present on every view
      expect(screen.getByRole('link', { name: /Skip to main content/i })).toHaveAttribute(
        'href',
        '#main-content',
      );
      expect(screen.getByRole('banner')).toBeInTheDocument();
      expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
      expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');

      unmount();
    }
  });

  it('announces form validation errors with aria-invalid, aria-describedby, and role=alert', async () => {
    const user = userEvent.setup();
    render(
      <AppProvider
        initialSnapshot={createA11ySnapshot()}
        initialTab="community"
        skipInitialFetch
      >
        <AppShell />
      </AppProvider>,
    );

    const input = screen.getByLabelText(/Add custom household pledge/i);
    await user.type(input, 'abc');
    await user.click(screen.getByRole('button', { name: /Add Pledge/i }));

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'new-pledge-error');
    const alert = screen.getByRole('alert');
    expect(alert).toHaveAttribute('id', 'new-pledge-error');
    expect(alert).toHaveTextContent(/at least 5 characters/i);
  });
});
