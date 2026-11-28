import { useCallback, useEffect, useRef } from 'react';
import { AppProviders } from './app/AppProviders';
import { AppRouter } from './app/AppRouter';
import { NAV_ITEMS } from './app/navConfig';
import { LocationSelectorModal } from './components/layout/LocationSelectorModal';
import { MobileNavDrawer } from './components/layout/MobileNavDrawer';
import { SidebarNav } from './components/layout/SidebarNav';
import { TopBar } from './components/layout/TopBar';
import { useAppActions, useAppState } from './context/AppContext';

/**
 * Primary application shell providing semantic landmarks, skip-to-content navigation,
 * polite screen-reader status announcements, accessible lazy-loaded tab views,
 * document title synchronization, and heading focus management on tab transitions.
 *
 * @returns Application workspace layout.
 * @complexity O(1)
 */
export function AppShell() {
  const {
    activeTab,
    mobileMenuOpen,
    locationModalOpen,
    location,
    loading,
    statusAnnouncement,
  } = useAppState();
  const {
    setActiveTab,
    setMobileMenuOpen,
    setLocationModalOpen,
    selectLocation,
    refreshSnapshot,
    announceStatus,
  } = useAppActions();

  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const didMountTabRef = useRef(false);

  const handleOpenMobileMenu = useCallback(
    () => setMobileMenuOpen(true),
    [setMobileMenuOpen],
  );
  const handleCloseMobileMenu = useCallback(
    () => setMobileMenuOpen(false),
    [setMobileMenuOpen],
  );
  const handleOpenLocationModal = useCallback(
    () => setLocationModalOpen(true),
    [setLocationModalOpen],
  );
  const handleCloseLocationModal = useCallback(
    () => setLocationModalOpen(false),
    [setLocationModalOpen],
  );
  const handleRefresh = useCallback(() => {
    void refreshSnapshot(true);
  }, [refreshSnapshot]);

  const activeNavMeta = NAV_ITEMS.find((item) => item.id === activeTab) ?? {
    id: activeTab,
    label: 'Air Quality',
    subtitle: 'CPCB AQI & 24h forecast',
  };

  useEffect(() => {
    document.title = `${activeNavMeta.label} – VayuSaathi AI`;
    if (!didMountTabRef.current) {
      didMountTabRef.current = true;
      return;
    }
    headingRef.current?.focus();
    announceStatus(`Navigated to ${activeNavMeta.label}.`);
  }, [activeNavMeta.label, announceStatus]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-lg focus:bg-teal-700 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <output aria-live="polite" aria-atomic="true" className="sr-only">
        {statusAnnouncement}
      </output>

      <div className="flex min-h-screen">
        <SidebarNav activeTab={activeTab} onSelectTab={setActiveTab} />

        <MobileNavDrawer
          isOpen={mobileMenuOpen}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onClose={handleCloseMobileMenu}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            activeLabel={activeNavMeta.label}
            location={location}
            loading={loading}
            onOpenMobileMenu={handleOpenMobileMenu}
            onOpenLocationModal={handleOpenLocationModal}
            onRefresh={handleRefresh}
          />

          <main
            id="main"
            tabIndex={-1}
            className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
          >
            <div className="mb-6">
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="text-2xl font-bold tracking-tight text-slate-900"
              >
                {activeNavMeta.label}
              </h1>
              <p className="mt-1 text-sm text-slate-600">{activeNavMeta.subtitle}</p>
            </div>

            <AppRouter activeTab={activeTab} locationId={location.id} />
          </main>

          <footer className="border-t border-slate-200 bg-white px-4 py-4 text-xs text-slate-600 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
              <p>
                VayuSaathi AI · Indian CPCB NAQI methodology &amp; deterministic exposure
                models
              </p>
              <p>Informational environmental guidance only — not medical advice.</p>
            </div>
          </footer>
        </div>
      </div>

      <LocationSelectorModal
        isOpen={locationModalOpen}
        currentLocation={location}
        onSelect={selectLocation}
        onClose={handleCloseLocationModal}
      />
    </div>
  );
}

/**
 * Root application component wrapping `AppShell` in `AppProviders`.
 *
 * @returns Root React tree.
 * @complexity O(1)
 */
export default function App() {
  return (
    <AppProviders>
      <AppShell />
    </AppProviders>
  );
}
