import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { CopyButton } from '../../src/components/CopyButton';
import { ErrorBoundary } from '../../src/components/ErrorBoundary';
import { StatusBanner } from '../../src/components/StatusBanner';
import { useAppActions } from '../../src/context/AppActionsContext';
import { useAppContext } from '../../src/context/AppContext';
import { useAppState } from '../../src/context/AppStateContext';
import {
  useAirQualityState,
  useCurrentPm25,
  useSimulatorState as useSimulatorSlice,
} from '../../src/context/selectors';
import { buildAirQualitySnapshot } from '../../src/test/builders';
import { renderWithProviders } from '../../src/test/test-utils';

function ThrowingChild({ state }: { state: { shouldThrow: boolean } }) {
  if (state.shouldThrow) throw new Error('Simulated render crash');
  return <div>Recovered Content</div>;
}

describe('App Shell, Navigation, Location Modal, ErrorBoundary & Shared Components', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders App with deterministic snapshot, switches tabs, opens mobile drawer and location modal', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/locations/search')) {
        return new Response(JSON.stringify({ results: [], presets: [] }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify(buildAirQualitySnapshot()), { status: 200 });
    });

    render(<App />);
    expect(
      (await screen.findAllByText(/Indicative CPCB-Breakpoint Estimate/i)).length,
    ).toBeGreaterThan(0);

    // Open Location Selector Modal from TopBar, filter via PrefixTrie, and select Bengaluru
    await user.click(screen.getByRole('button', { name: /Change location/i }));
    const searchInput = screen.getByLabelText(/Search city name/i);
    await user.type(searchInput, 'Beng');
    const bengaluruBtn = screen.getByRole('button', { name: /Bengaluru/i });
    await user.click(bengaluruBtn);
    expect(screen.getAllByText(/Bengaluru/i).length).toBeGreaterThan(0);

    // Open mobile nav drawer and navigate to Indoor Air
    await user.click(screen.getByRole('button', { name: /Open navigation menu/i }));
    const mobileNavButtons = screen.getAllByRole('button', { name: /Indoor Air/i });
    const lastMobileBtn = mobileNavButtons.at(-1);
    expect(lastMobileBtn).toBeDefined();
    if (lastMobileBtn) await user.click(lastMobileBtn);
    expect(await screen.findByText(/Room Dimensions & Sources/i)).toBeInTheDocument();

    // Refresh button triggers fetch
    await user.click(screen.getByRole('button', { name: /Refresh air quality data/i }));
    expect(globalThis.fetch).toHaveBeenCalled();
  });

  it('catches render errors in ErrorBoundary and supports Retry recovery', async () => {
    const user = userEvent.setup();
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const flag = { shouldThrow: true };

    render(
      <ErrorBoundary>
        <ThrowingChild state={flag} />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/unexpected display error/i);
    flag.shouldThrow = false;
    await user.click(screen.getByRole('button', { name: /Reload Section/i }));
    expect(screen.getByText('Recovered Content')).toBeInTheDocument();
    consoleSpy.mockRestore();
  });

  it('exercises CopyButton clipboard success/failure, StatusBanner tones, and context guards', async () => {
    const user = userEvent.setup();
    const writeText = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    render(
      <div>
        <CopyButton text="Report body" label="Copy Draft" copiedLabel="Copied Draft" />
        <StatusBanner variant="info">Info body</StatusBanner>
        <StatusBanner variant="warning">Warn body</StatusBanner>
        <StatusBanner variant="error">Err body</StatusBanner>
      </div>,
    );

    const copyBtn = screen.getByRole('button', { name: /Copy Draft/i });
    await user.click(copyBtn);
    expect(await screen.findByText(/Copied Draft/i)).toBeInTheDocument();

    fireEvent.click(copyBtn);
    expect(screen.getByRole('alert')).toHaveTextContent('Err body');

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function BadStateConsumer() {
      useAppState();
      return null;
    }
    function BadActionConsumer() {
      useAppActions();
      return null;
    }
    expect(() => render(<BadStateConsumer />)).toThrow(/useAppState must be used inside/);
    expect(() => render(<BadActionConsumer />)).toThrow(
      /useAppActions must be used inside/,
    );
    consoleSpy.mockRestore();

    function SelectorProbe() {
      const { location } = useAirQualityState();
      const pm25 = useCurrentPm25();
      const sim = useSimulatorSlice();
      const combined = useAppContext();
      return (
        <div>
          <span>{location.name}</span>
          <span>{pm25 ?? 'none'}</span>
          <span>{sim.simTarget}</span>
          <span>{combined.activeTab}</span>
        </div>
      );
    }
    renderWithProviders(<SelectorProbe />);
    expect(screen.getByText('New Delhi')).toBeInTheDocument();
  });
});
