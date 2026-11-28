import { memo } from 'react';
import { MapPin, Menu, RefreshCw } from 'lucide-react';
import type { LocationPoint } from '@vayu/shared';

interface TopBarProps {
  activeLabel: string;
  location: LocationPoint;
  loading: boolean;
  onOpenMobileMenu: () => void;
  onOpenLocationModal: () => void;
  onRefresh: () => void;
}

/**
 * Sticky application header displaying current section breadcrumb, city picker trigger, and refresh button.
 *
 * @param props - Active view label, selected city, loading indicator, and action handlers.
 * @returns Semantic `<header>` landmark.
 * @complexity O(1)
 */
export const TopBar = memo(function TopBar({
  activeLabel,
  location,
  loading,
  onOpenMobileMenu,
  onOpenLocationModal,
  onRefresh,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden"
        >
          <Menu aria-hidden="true" className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <span className="truncate font-semibold text-slate-900">{activeLabel}</span>
            <span aria-hidden="true" className="hidden sm:inline">
              /
            </span>
            <span className="hidden truncate sm:inline">
              {location.name}
              {location.region ? `, ${location.region}` : ''}
            </span>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenLocationModal}
          aria-label={`Change location, currently ${location.name}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-teal-700" />
          <span className="max-w-[110px] truncate sm:max-w-[140px]">{location.name}</span>
        </button>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Refresh air quality data"
          className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <RefreshCw
            aria-hidden="true"
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
          />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>
    </header>
  );
});
