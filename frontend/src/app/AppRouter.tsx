import { Suspense, lazy } from 'react';
import type { NavTabId } from '@vayu/shared';
import { ErrorBoundary } from '../components/ErrorBoundary';

const DashboardView = lazy(() => import('../features/dashboard'));
const DailyPlannerView = lazy(() => import('../features/routine'));
const IndoorAirView = lazy(() => import('../features/indoor-air'));
const CommuteView = lazy(() => import('../features/commute'));
const WhatIfSimulatorView = lazy(() => import('../features/what-if'));
const CommunityHubView = lazy(() => import('../features/community'));

function SectionLoadingFallback() {
  return (
    <output
      aria-busy="true"
      className="block rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-700"
    >
      Loading section...
    </output>
  );
}

interface AppRouterProps {
  activeTab: NavTabId;
  locationId: string;
}

/**
 * Code-split feature view switcher wrapping each lazy route in a per-section
 * `ErrorBoundary` and accessible `Suspense` fallback.
 *
 * @param props - Active section tab and location identifier used as reset key.
 * @returns Active feature view inside ErrorBoundary + Suspense.
 * @complexity O(1)
 */
export function AppRouter({ activeTab, locationId }: AppRouterProps) {
  return (
    <ErrorBoundary key={`${activeTab}:${locationId}`}>
      <Suspense fallback={<SectionLoadingFallback />}>
        {activeTab === 'dashboard' && <DashboardView />}
        {activeTab === 'planner' && <DailyPlannerView />}
        {activeTab === 'indoor' && <IndoorAirView />}
        {activeTab === 'commute' && <CommuteView />}
        {activeTab === 'simulator' && <WhatIfSimulatorView />}
        {activeTab === 'community' && <CommunityHubView />}
      </Suspense>
    </ErrorBoundary>
  );
}
