import { memo } from 'react';
import { MapPin, Menu, RefreshCw } from 'lucide-react';
import type { LocationPoint } from '../../types/vayu';

interface TopBarProps {
  activeLabel: string;
  location: LocationPoint;
  loading: boolean;
  onOpenMobileMenu: () => void;
  onOpenLocationModal: () => void;
  onRefresh: () => void;
}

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
          className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-teal-700 lg:hidden"
        >
          <Menu aria-hidden="true" className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <span className="truncate font-semibold text-slate-900">
              {activeLabel}
            </span>
            <span aria-hidden="true" className="hidden sm:inline">/</span>
            <span className="hidden truncate sm:inline">
              {location.name}
              {location.region ? `, ${location.region}` : ''}
            </span>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenLocationModal}
          aria-label={`Change location, currently ${location.name}`}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0"
        >
          <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-teal-700" />
          <span className="max-w-[140px] truncate">{location.name}</span>
        </button>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Refresh air quality data"
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60 whitespace-nowrap shrink-0"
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
