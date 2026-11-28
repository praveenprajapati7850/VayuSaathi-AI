import { useCallback, useState } from 'react';
import type { HouseholdPledge, HouseholdProfile, LocationPoint } from '@vayu/shared';
import {
  loadSavedLocation,
  loadSavedPledges,
  loadSavedProfile,
  saveLocation,
  savePledges,
  saveProfile,
} from '../services/storage';
import { createCustomPledge, togglePledgeById } from './pledgeHelpers';

/**
 * Manages persisted location, household profile, and clean-air pledges in `localStorage`.
 *
 * @param initialLocation - Optional override location for deterministic testing.
 * @param onAnnounce - Callback emitting polite screen-reader status announcements.
 * @returns Persisted state slices and stable mutator callbacks.
 * @complexity O(1) for location/profile updates; O(p) for pledge toggling.
 */
export function useHouseholdStorage(
  initialLocation: LocationPoint | undefined,
  onAnnounce: (message: string) => void,
) {
  const [location, setLocation] = useState<LocationPoint>(
    () => initialLocation ?? loadSavedLocation(),
  );
  const [profile, setProfile] = useState<HouseholdProfile>(loadSavedProfile);
  const [pledges, setPledges] = useState<HouseholdPledge[]>(loadSavedPledges);

  const commitLocation = useCallback((next: LocationPoint) => {
    setLocation(next);
    saveLocation(next);
  }, []);

  const updateProfile = useCallback((next: HouseholdProfile) => {
    setProfile(next);
    saveProfile(next);
  }, []);

  const togglePledge = useCallback((id: string) => {
    setPledges((prev) => {
      const next = togglePledgeById(prev, id);
      savePledges(next);
      return next;
    });
  }, []);

  const addPledge = useCallback(
    (title: string, category: HouseholdPledge['category']) => {
      setPledges((prev) => {
        const next = [createCustomPledge(title, category), ...prev];
        savePledges(next);
        return next;
      });
      onAnnounce(`Added household pledge: ${title}.`);
    },
    [onAnnounce],
  );

  return {
    location,
    profile,
    pledges,
    commitLocation,
    updateProfile,
    togglePledge,
    addPledge,
  };
}
