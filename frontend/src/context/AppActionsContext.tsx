import { createContext, useContext } from 'react';
import type {
  HouseholdPledge,
  HouseholdProfile,
  LocationPoint,
  NavTabId,
  TransportModeId,
} from '@vayu/shared';

/** Stable action callbacks exposed via `AppActionsContext` to avoid unnecessary re-renders. */
export interface AppActionsValue {
  readonly setActiveTab: (tab: NavTabId) => void;
  readonly setMobileMenuOpen: (open: boolean) => void;
  readonly setLocationModalOpen: (open: boolean) => void;
  readonly selectLocation: (next: LocationPoint) => void;
  readonly updateProfile: (next: HouseholdProfile) => void;
  readonly togglePledge: (id: string) => void;
  readonly addPledge: (title: string, category: HouseholdPledge['category']) => void;
  readonly refreshSnapshot: (force?: boolean) => Promise<void>;
  readonly announceStatus: (message: string) => void;
  readonly setSimBaseline: (mode: TransportModeId) => void;
  readonly setSimTarget: (mode: TransportModeId) => void;
  readonly setSimDistanceKm: (km: number) => void;
  readonly setSimTripsPerWeek: (trips: number) => void;
  readonly compareInSimulator: (targetMode: TransportModeId, distKm: number) => void;
}

/** React context holding memoized application action dispatchers. */
export const AppActionsContext = createContext<AppActionsValue | null>(null);

/**
 * Reads stable action dispatchers without subscribing to state value updates.
 *
 * @returns Stable `AppActionsValue` object.
 * @throws Error when called outside an `<AppProvider>`.
 * @complexity O(1)
 */
export function useAppActions(): AppActionsValue {
  const ctx = useContext(AppActionsContext);
  if (!ctx) {
    throw new Error('useAppActions must be used inside an AppProvider.');
  }
  return ctx;
}
