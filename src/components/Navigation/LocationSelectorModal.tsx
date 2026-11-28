import { useEffect, useRef, useState } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import { useAccessibleDialog } from '../../hooks/useAccessibleDialog';
import {
  FALLBACK_PRESET_LOCATIONS,
  searchLocationsApi,
} from '../../services/apiClient';
import type { LocationPoint } from '../../types/vayu';

interface LocationSelectorModalProps {
  isOpen: boolean;
  currentLocation: LocationPoint;
  onSelect: (loc: LocationPoint) => void;
  onClose: () => void;
}

export function LocationSelectorModal({
  isOpen,
  currentLocation,
  onSelect,
  onClose,
}: LocationSelectorModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationPoint[]>([]);
  const [presets, setPresets] = useState<LocationPoint[]>(FALLBACK_PRESET_LOCATIONS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const { dialogRef } = useAccessibleDialog({
    isOpen,
    onClose,
    initialFocusRef: searchInputRef,
  });

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();

    const timer = setTimeout(
      async () => {
        setLoading(true);
        setError(null);
        try {
          const res = await searchLocationsApi(query, controller.signal);
          if (!controller.signal.aborted) {
            setResults(res.results);
            setPresets(res.presets);
          }
        } catch (err) {
          if (controller.signal.aborted) return;
          setError(
            err instanceof Error
              ? err.message
              : 'Location search is temporarily unavailable.',
          );
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      },
      query.trim().length >= 2 ? 250 : 0,
    );

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, query]);

  const displayedList = query.trim().length >= 2 ? results : presets;

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby="location-modal-title"
      aria-describedby="location-modal-desc"
      className="fixed inset-0 z-50 m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-xl overflow-visible rounded-xl border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/45"
    >
      <div className="w-full rounded-xl bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2
              id="location-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              Select Location
            </h2>
            <p id="location-modal-desc" className="mt-0.5 text-xs text-slate-600">
              Search any city globally via Open-Meteo geocoding or choose a major Indian city.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close location selector"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          <label htmlFor="city-search-input" className="sr-only">
            Search city name
          </label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500"
            />
            <input
              ref={searchInputRef}
              id="city-search-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search city (e.g. Jaipur, Lucknow, Bengaluru, London)..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-500 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
            />
          </div>

          {error && (
            <p className="mt-3 text-xs text-rose-700" role="alert">
              {error}
            </p>
          )}

          <div className="mt-4">
            <output
              aria-live="polite"
              className="block text-xs font-medium text-slate-600"
            >
              {query.trim().length >= 2
                ? loading
                  ? 'Searching locations...'
                  : `${displayedList.length} matching location${displayedList.length === 1 ? '' : 's'}`
                : 'Major Indian Cities'}
            </output>

            <ul className="mt-2 max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
              {displayedList.length === 0 && !loading ? (
                <li className="px-4 py-6 text-center text-sm text-slate-600">
                  No matching cities found for &ldquo;{query}&rdquo;. Try another spelling.
                </li>
              ) : (
                displayedList.map((loc) => {
                  const isActive =
                    Math.abs(loc.lat - currentLocation.lat) < 0.01 &&
                    Math.abs(loc.lon - currentLocation.lon) < 0.01;
                  return (
                    <li key={loc.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(loc);
                          onClose();
                        }}
                        className={`flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-700 ${
                          isActive ? 'bg-teal-50/50' : ''
                        }`}
                      >
                        <div className="min-w-0 pr-3">
                          <div className="flex items-center gap-2">
                            <MapPin
                              aria-hidden="true"
                              className="h-3.5 w-3.5 shrink-0 text-teal-700"
                            />
                            <span className="truncate text-sm font-medium text-slate-900">
                              {loc.name}
                            </span>
                            {isActive && (
                              <span className="text-xs font-medium text-teal-800">
                                · Active
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate pl-5 text-xs text-slate-600">
                            {[loc.region, loc.country].filter(Boolean).join(', ')}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-xs text-slate-500 tabular-nums">
                          {loc.lat.toFixed(2)}°, {loc.lon.toFixed(2)}°
                        </span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </div>
      </div>
    </dialog>
  );
}
