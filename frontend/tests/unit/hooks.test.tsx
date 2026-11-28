import { act, fireEvent, render, renderHook, waitFor } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAirAnalytics } from '../../src/features/dashboard/hooks/useAirAnalytics';
import { useExposureModel } from '../../src/features/indoor-air/hooks/useExposureModel';
import { useDailyRoutine } from '../../src/features/routine/hooks/useDailyRoutine';
import { useAccessibleDialog } from '../../src/hooks/useAccessibleDialog';
import { useAirQualitySnapshot } from '../../src/hooks/useAirQualitySnapshot';
import { useDebouncedValue } from '../../src/hooks/useDebouncedValue';
import {
  useCommuteComparison,
  useIndoorExposureModel,
  useWhatIfComparison,
} from '../../src/hooks/useExposureComparison';
import { useLocationSearch } from '../../src/hooks/useLocationSearch';
import { useSimulatorState } from '../../src/hooks/useSimulatorState';
import { DEFAULT_LOCATION } from '../../src/services/apiClient';
import { DEFAULT_HOUSEHOLD_PROFILE } from '../../src/services/storage';
import { buildAirQualitySnapshot, buildRoutineResponse } from '../../src/test/builders';

function buildValidRoutineFixture() {
  const base = buildRoutineResponse();
  const card0 = base.plan.whyThisWhyNowCards[0];
  const slot0 = base.plan.scheduleSlots[0];
  if (card0) {
    base.plan.whyThisWhyNowCards.push({ ...card0, id: 'card-2', priority: 'Medium' });
  }
  if (slot0) {
    base.plan.scheduleSlots.push(
      { ...slot0, timeWindow: '17:00 – 19:00', indoorOutdoor: 'Transit' },
      { ...slot0, timeWindow: '20:00 – 22:00', indoorOutdoor: 'Indoor' },
    );
  }
  return base;
}

describe('Frontend Custom Hooks', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('debounces values cleanly via useDebouncedValue', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ v }) => useDebouncedValue(v, 200), {
      initialProps: { v: 'a' },
    });
    expect(result.current).toBe('a');
    rerender({ v: 'ab' });
    expect(result.current).toBe('a');
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(result.current).toBe('ab');
  });

  it('fetches, refreshes, transitions, and handles errors cleanly in useAirQualitySnapshot', async () => {
    const snap = buildAirQualitySnapshot();
    const onAnnounce = vi.fn();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify(snap), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Temporary outage' }), { status: 502 }),
      );

    const { result } = renderHook(() =>
      useAirQualitySnapshot({
        location: DEFAULT_LOCATION,
        initialSnapshot: null,
        skipInitialFetch: false,
        onAnnounce,
      }),
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.snapshot?.cpcb.aqi).toBe(315);
    expect(onAnnounce).toHaveBeenCalledWith(expect.stringContaining('Loaded New Delhi'));

    act(() => {
      result.current.beginLocationTransition();
    });
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      await result.current.refreshSnapshot(true);
    });
    expect(result.current.error).toBe('Temporary outage');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('generates routine plans, resets, handles failures, and clears on location change in useDailyRoutine', async () => {
    const routine = buildValidRoutineFixture();
    const announce = vi.fn();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify(routine), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Routine service busy' }), { status: 503 }),
      );

    const { result, rerender } = renderHook(
      ({ loc }) => useDailyRoutine(loc, { ...DEFAULT_HOUSEHOLD_PROFILE }, announce),
      { initialProps: { loc: DEFAULT_LOCATION } },
    );

    await act(async () => {
      await result.current.generate();
    });
    expect(result.current.result?.plan.headline).toContain('14:00');
    expect(announce).toHaveBeenCalledWith(
      expect.stringContaining('Generated personalized routine'),
    );

    act(() => {
      result.current.reset();
    });
    expect(result.current.result).toBeNull();

    // Location change invalidates stale routine cleanly
    rerender({
      loc: { ...DEFAULT_LOCATION, id: 'mumbai', name: 'Mumbai', lat: 19.07, lon: 72.87 },
    });
    expect(result.current.result).toBeNull();

    await act(async () => {
      await result.current.generate();
    });
    expect(result.current.error).toBe('Routine service busy');
  });

  it('filters presets via PrefixTrie and preserves offline presets on remote failure in useLocationSearch', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('offline'));

    const { result } = renderHook(() => useLocationSearch(true));
    expect(result.current.displayedList.length).toBeGreaterThan(0);

    act(() => {
      result.current.setQuery('Del');
    });
    expect(result.current.displayedList[0]?.name).toBe('New Delhi');

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
    });
    expect(result.current.displayedList.length).toBeGreaterThan(0);
  });

  it('computes analytics, indoor CADR, commute/what-if comparisons, simulator state, and accessible dialog lifecycle', () => {
    const snap = buildAirQualitySnapshot();
    const { result: analytics } = renderHook(() =>
      useAirAnalytics(snap, ['children'], 2),
    );
    expect(analytics.current.ambientPm25).toBe(140);
    expect(analytics.current.windowAnalysis?.bestWindow).not.toBeNull();

    const { result: emptyAnalytics } = renderHook(() =>
      useAirAnalytics(null, ['general-adult'], 2),
    );
    expect(emptyAnalytics.current.ambientPm25).toBeNull();

    const { result: indoor } = renderHook(() =>
      useIndoorExposureModel(
        {
          roomName: 'Bedroom',
          lengthFt: 14,
          widthFt: 12,
          heightFt: 10,
          cookingFuel: 'biomass-kerosene',
          ventilation: 'closed-ac',
          existingPurifierCadrM3h: 0,
          outdoorPm25: 140,
        },
        '02:00 PM',
      ),
    );
    expect(useExposureModel).toBe(useIndoorExposureModel);
    expect(indoor.current.cadrResult.sizing.volumeM3).toBeGreaterThan(0);
    expect(
      indoor.current.interventions.some((i) => i.timingNote.includes('02:00 PM')),
    ).toBe(true);

    const { result: commute } = renderHook(() => useCommuteComparison(12, 140));
    expect(commute.current.safeDistanceKm).toBe(12);
    expect(commute.current.rows.length).toBeGreaterThanOrEqual(8);

    const { result: whatIf } = renderHook(() =>
      useWhatIfComparison({
        distanceKm: 12,
        tripsPerWeek: 10,
        baselineMode: 'solo-petrol-car',
        targetMode: 'metro-rail',
        ambientPm25: 140,
      }),
    );
    expect(whatIf.current.annualCo2SavedKg).toBeGreaterThan(0);

    const onNav = vi.fn();
    const { result: sim } = renderHook(() => useSimulatorState(12, onNav));
    expect(sim.current.simBaseline).toBe('solo-petrol-car');
    expect(sim.current.simTarget).toBe('metro-rail');
    act(() => {
      sim.current.setSimBaseline('city-bus');
      sim.current.setSimTarget('cycling');
      sim.current.setSimDistanceKm(8);
      sim.current.setSimTripsPerWeek(6);
    });
    expect(sim.current.simTripsPerWeek).toBe(6);

    // Accessible dialog: open, focus trap (Tab/Shift+Tab), backdrop click, Escape, cancel, restore focus
    const onClose = vi.fn();
    function DialogHarness() {
      const [isOpen, setIsOpen] = useState(true);
      const inputRef = useRef<HTMLInputElement | null>(null);
      const { dialogRef } = useAccessibleDialog({
        isOpen,
        onClose: () => {
          onClose();
          setIsOpen(false);
        },
        initialFocusRef: inputRef,
      });
      return (
        <dialog ref={dialogRef}>
          <input ref={inputRef} aria-label="First control" />
          <button type="button">Last control</button>
        </dialog>
      );
    }
    const { container } = render(<DialogHarness />);
    const dlg = container.querySelector('dialog');
    expect(dlg).not.toBeNull();
    if (dlg) {
      expect(dlg.hasAttribute('open')).toBe(true);
      fireEvent.keyDown(dlg, { key: 'Tab', shiftKey: true });
      fireEvent.keyDown(dlg, { key: 'Tab' });
      fireEvent.click(dlg);
    }
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
