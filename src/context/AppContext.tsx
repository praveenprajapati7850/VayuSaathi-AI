import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { fetchAirQualityApi } from '../services/apiClient';
import {
  loadSavedLocation,
  loadSavedPledges,
  loadSavedProfile,
  saveLocation,
  savePledges,
  saveProfile,
} from '../services/storage';
import type {
  AirQualitySnapshot,
  HouseholdPledge,
  HouseholdProfile,
  LocationPoint,
  NavTabId,
  TransportModeId,
} from '../types/vayu';

export interface AppContextValue {
  activeTab: NavTabId;
  setActiveTab: (tab: NavTabId) => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  locationModalOpen: boolean;
  setLocationModalOpen: (open: boolean) => void;
  location: LocationPoint;
  selectLocation: (next: LocationPoint) => void;
  profile: HouseholdProfile;
  updateProfile: (next: HouseholdProfile) => void;
  pledges: HouseholdPledge[];
  togglePledge: (id: string) => void;
  addPledge: (title: string, category: HouseholdPledge['category']) => void;
  snapshot: AirQualitySnapshot | null;
  loading: boolean;
  error: string | null;
  refreshSnapshot: (bypassCache?: boolean) => Promise<void>;
  statusAnnouncement: string;
  announceStatus: (message: string) => void;
  simBaseline: TransportModeId;
  setSimBaseline: (mode: TransportModeId) => void;
  simTarget: TransportModeId;
  setSimTarget: (mode: TransportModeId) => void;
  simDistanceKm: number;
  setSimDistanceKm: (km: number) => void;
  simTripsPerWeek: number;
  setSimTripsPerWeek: (trips: number) => void;
  compareInSimulator: (targetMode: TransportModeId, distKm: number) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export interface AppProviderProps {
  children?: ReactNode;
  initialSnapshot?: AirQualitySnapshot | null;
  initialLocation?: LocationPoint;
  initialTab?: NavTabId;
  skipInitialFetch?: boolean;
}

function formatLoadedAnnouncement(data: AirQualitySnapshot): string {
  const indexSummary =
    data.cpcb.aqi !== null
      ? `AQI ${data.cpcb.aqi}, ${data.cpcb.category}`
      : data.cpcb.category;
  return `Loaded ${data.location.name} air quality: ${indexSummary}.`;
}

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

  const [location, setLocation] = useState<LocationPoint>(
    () => initialLocation ?? loadSavedLocation(),
  );
  const [profile, setProfile] = useState<HouseholdProfile>(() => loadSavedProfile());
  const [pledges, setPledges] = useState<HouseholdPledge[]>(() => loadSavedPledges());

  const [snapshot, setSnapshot] = useState<AirQualitySnapshot | null>(initialSnapshot);
  const [loading, setLoading] = useState<boolean>(
    !skipInitialFetch && initialSnapshot === null,
  );
  const [error, setError] = useState<string | null>(null);
  const [statusAnnouncement, setStatusAnnouncement] = useState<string>('');

  const [simBaseline, setSimBaseline] = useState<TransportModeId>('solo-petrol-car');
  const [simTarget, setSimTarget] = useState<TransportModeId>('metro-rail');
  const [simDistanceKm, setSimDistanceKm] = useState<number>(
    () => profile.commuteDistanceKm,
  );
  const [simTripsPerWeek, setSimTripsPerWeek] = useState<number>(10);

  const activeRequestRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const announceStatus = useCallback((message: string) => {
    setStatusAnnouncement(message);
  }, []);

  /**
   * Single unified air-quality fetch handler with AbortController cancellation
   * and monotonic request-sequence protection against out-of-order stale responses.
   */
  const executeAirQualityFetch = useCallback(
    (
      targetLocation: LocationPoint,
      bypassCache: boolean,
    ): { controller: AbortController; promise: Promise<void> } => {
      activeRequestRef.current?.abort();
      const controller = new AbortController();
      activeRequestRef.current = controller;
      const requestId = ++requestSeqRef.current;

      const promise = fetchAirQualityApi(
        targetLocation,
        bypassCache,
        controller.signal,
      )
        .then((data) => {
          if (controller.signal.aborted || requestId !== requestSeqRef.current) {
            return;
          }
          setSnapshot(data);
          setError(null);
          setLoading(false);
          setStatusAnnouncement(formatLoadedAnnouncement(data));
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted || requestId !== requestSeqRef.current) {
            return;
          }
          const message =
            err instanceof Error
              ? err.message
              : 'Unable to reach air-quality forecast service.';
          setError(message);
          setLoading(false);
          setStatusAnnouncement(`Air quality update failed: ${message}`);
        });

      return { controller, promise };
    },
    [],
  );

  useEffect(() => {
    if (skipInitialFetch) return;
    const { controller } = executeAirQualityFetch(location, false);
    return () => {
      controller.abort();
    };
  }, [executeAirQualityFetch, location, skipInitialFetch]);

  const setActiveTab = useCallback((tab: NavTabId) => {
    setActiveTabState(tab);
    setMobileMenuOpen(false);
  }, []);

  const selectLocation = useCallback((next: LocationPoint) => {
    setLoading(true);
    setError(null);
    setLocation(next);
    saveLocation(next);
    setStatusAnnouncement(`Switched active city to ${next.name}.`);
  }, []);

  const updateProfile = useCallback((next: HouseholdProfile) => {
    setProfile(next);
    saveProfile(next);
  }, []);

  const togglePledge = useCallback((id: string) => {
    setPledges((prev) => {
      const next = prev.map((item) =>
        item.id === id
          ? {
              ...item,
              completed: !item.completed,
              updatedAtIso: new Date().toISOString(),
            }
          : item,
      );
      savePledges(next);
      return next;
    });
  }, []);

  const addPledge = useCallback(
    (title: string, category: HouseholdPledge['category']) => {
      const item: HouseholdPledge = {
        id: `custom-${Date.now()}`,
        title,
        category,
        estimatedCo2Impact: 'Custom household clean-air action',
        completed: true,
        updatedAtIso: new Date().toISOString(),
      };
      setPledges((prev) => {
        const next = [item, ...prev];
        savePledges(next);
        return next;
      });
      setStatusAnnouncement(`Added household pledge: ${title}.`);
    },
    [],
  );

  const refreshSnapshot = useCallback(
    async (bypassCache = true) => {
      setLoading(true);
      setError(null);
      const { promise } = executeAirQualityFetch(location, bypassCache);
      await promise;
    },
    [executeAirQualityFetch, location],
  );

  const compareInSimulator = useCallback(
    (targetMode: TransportModeId, distKm: number) => {
      setSimTarget(targetMode);
      setSimDistanceKm(distKm);
      setActiveTabState('simulator');
    },
    [],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      activeTab,
      setActiveTab,
      mobileMenuOpen,
      setMobileMenuOpen,
      locationModalOpen,
      setLocationModalOpen,
      location,
      selectLocation,
      profile,
      updateProfile,
      pledges,
      togglePledge,
      addPledge,
      snapshot,
      loading,
      error,
      refreshSnapshot,
      statusAnnouncement,
      announceStatus,
      simBaseline,
      setSimBaseline,
      simTarget,
      setSimTarget,
      simDistanceKm,
      setSimDistanceKm,
      simTripsPerWeek,
      setSimTripsPerWeek,
      compareInSimulator,
    }),
    [
      activeTab,
      setActiveTab,
      mobileMenuOpen,
      locationModalOpen,
      location,
      selectLocation,
      profile,
      updateProfile,
      pledges,
      togglePledge,
      addPledge,
      snapshot,
      loading,
      error,
      refreshSnapshot,
      statusAnnouncement,
      announceStatus,
      simBaseline,
      simTarget,
      simDistanceKm,
      simTripsPerWeek,
      compareInSimulator,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside an AppProvider.');
  }
  return ctx;
}
