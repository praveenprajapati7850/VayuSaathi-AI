import { useCallback, useMemo, useState, type ReactNode } from 'react';
import type { AirQualitySnapshot, LocationPoint, NavTabId } from '@vayu/shared';
import { useAirQualitySnapshot } from '../hooks/useAirQualitySnapshot';
import { useSimulatorState } from '../hooks/useSimulatorState';
import {
  AppActionsContext,
  useAppActions,
  type AppActionsValue,
} from './AppActionsContext';
import { AppStateContext, useAppState, type AppStateValue } from './AppStateContext';
import { useHouseholdStorage } from './useHouseholdStorage';

/** Combined state and actions shape returned by `useAppContext`. */
export type AppContextValue = AppStateValue & AppActionsValue;

/** Props accepted by `AppProvider` for runtime and deterministic test composition. */
export interface AppProviderProps {
  children: ReactNode;
  initialSnapshot?: AirQualitySnapshot | null;
  initialLocation?: LocationPoint;
  initialTab?: NavTabId;
  skipInitialFetch?: boolean;
}

/**
 * Centralized split-context provider managing active city, live air-quality snapshot,
 * household profile, pledges, simulator inputs, and polite screen-reader announcements.
 * @complexity O(1)
 */
export function AppProvider({
  children,
  initialSnapshot = null,
  initialLocation,
  initialTab = 'dashboard',
  skipInitialFetch = false,
}: AppProviderProps) {
  const [activeTab, setActiveTabState] = useState<NavTabId>(initialTab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  const announceStatus = useCallback(
    (message: string) => setStatusAnnouncement(message),
    [],
  );

  const {
    location,
    profile,
    pledges,
    commitLocation,
    updateProfile,
    togglePledge,
    addPledge,
  } = useHouseholdStorage(initialLocation, announceStatus);

  const {
    snapshot,
    isLoading: loading,
    error,
    beginLocationTransition,
    refreshSnapshot,
  } = useAirQualitySnapshot({
    location,
    initialSnapshot,
    skipInitialFetch,
    onAnnounce: announceStatus,
  });

  const setActiveTab = useCallback((tab: NavTabId) => {
    setActiveTabState(tab);
    setMobileMenuOpen(false);
  }, []);

  const {
    simBaseline,
    simTarget,
    simDistanceKm,
    simTripsPerWeek,
    setSimBaseline,
    setSimTarget,
    setSimDistanceKm,
    setSimTripsPerWeek,
    compareInSimulator,
  } = useSimulatorState(profile.commuteDistanceKm, setActiveTab);

  const selectLocation = useCallback(
    (next: LocationPoint) => {
      beginLocationTransition();
      commitLocation(next);
      announceStatus(`Switched active city to ${next.name}.`);
    },
    [announceStatus, beginLocationTransition, commitLocation],
  );

  const stateValue = useMemo<AppStateValue>(
    () => ({
      activeTab,
      mobileMenuOpen,
      locationModalOpen,
      location,
      profile,
      pledges,
      snapshot,
      loading,
      error,
      statusAnnouncement,
      simBaseline,
      simTarget,
      simDistanceKm,
      simTripsPerWeek,
    }),
    [
      activeTab,
      mobileMenuOpen,
      locationModalOpen,
      location,
      profile,
      pledges,
      snapshot,
      loading,
      error,
      statusAnnouncement,
      simBaseline,
      simTarget,
      simDistanceKm,
      simTripsPerWeek,
    ],
  );

  const actionsValue = useMemo<AppActionsValue>(
    () => ({
      setActiveTab,
      setMobileMenuOpen,
      setLocationModalOpen,
      selectLocation,
      updateProfile,
      togglePledge,
      addPledge,
      refreshSnapshot,
      announceStatus,
      setSimBaseline,
      setSimTarget,
      setSimDistanceKm,
      setSimTripsPerWeek,
      compareInSimulator,
    }),
    [
      setActiveTab,
      selectLocation,
      updateProfile,
      togglePledge,
      addPledge,
      refreshSnapshot,
      announceStatus,
      setSimBaseline,
      setSimTarget,
      setSimDistanceKm,
      setSimTripsPerWeek,
      compareInSimulator,
    ],
  );

  return (
    <AppActionsContext.Provider value={actionsValue}>
      <AppStateContext.Provider value={stateValue}>{children}</AppStateContext.Provider>
    </AppActionsContext.Provider>
  );
}

/** Convenience hook combining `useAppState()` and `useAppActions()`. @complexity O(1) */
export function useAppContext(): AppContextValue {
  const state = useAppState();
  const actions = useAppActions();
  return useMemo(() => ({ ...state, ...actions }), [state, actions]);
}

export { useAppActions, useAppState };
export type { AppActionsValue, AppStateValue };
