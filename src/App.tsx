import { useCallback } from 'react';
import { CommunityHubView } from './components/Community/CommunityHubView';
import { DashboardView } from './components/Dashboard/DashboardView';
import { IndoorAirView } from './components/IAQ/IndoorAirView';
import { LocationSelectorModal } from './components/Navigation/LocationSelectorModal';
import { MobileNavDrawer } from './components/Navigation/MobileNavDrawer';
import { NAV_ITEMS } from './components/Navigation/navItems';
import { SidebarNav } from './components/Navigation/SidebarNav';
import { TopBar } from './components/Navigation/TopBar';
import { DailyPlannerView } from './components/Routine/DailyPlannerView';
import { CommuteView } from './components/Transit/CommuteView';
import { WhatIfSimulatorView } from './components/Transit/WhatIfSimulatorView';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { AppProvider, useAppContext } from './context/AppContext';

export function AppShell() {
  const {
    activeTab,
    setActiveTab,
    mobileMenuOpen,
    setMobileMenuOpen,
    locationModalOpen,
    setLocationModalOpen,
    location,
    selectLocation,
    loading,
    refreshSnapshot,
    statusAnnouncement,
  } = useAppContext();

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

  const activeNavMeta =
    NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-teal-700 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg"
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
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8"
          >
            <div className="mb-6">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {activeNavMeta.label}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {activeNavMeta.subtitle}
              </p>
            </div>

            <ErrorBoundary key={`${activeTab}:${location.id}`}>
              {activeTab === 'dashboard' && <DashboardView />}
              {activeTab === 'planner' && <DailyPlannerView />}
              {activeTab === 'indoor' && <IndoorAirView />}
              {activeTab === 'commute' && <CommuteView />}
              {activeTab === 'simulator' && <WhatIfSimulatorView />}
              {activeTab === 'community' && <CommunityHubView />}
            </ErrorBoundary>
          </main>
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

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
