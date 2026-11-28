import { useCallback, useRef } from 'react';
import { Search, X } from 'lucide-react';
import type { LocationPoint } from '@vayu/shared';
import { useAccessibleDialog } from '../../hooks/useAccessibleDialog';
import { useLocationSearch } from '../../hooks/useLocationSearch';
import { LocationListItem } from './LocationListItem';

interface LocationSelectorModalProps {
  isOpen: boolean;
  currentLocation: LocationPoint;
  onSelect: (loc: LocationPoint) => void;
  onClose: () => void;
}

/**
 * Accessible modal for choosing a major Indian preset city or searching globally.
 * Delegates O(m) `PrefixTrie` filtering and debounced remote geocoding to `useLocationSearch`.
 *
 * @param props - Modal visibility, current active location, select and close callbacks.
 * @returns Native `<dialog>` modal with live result count announcement.
 * @complexity O(m + r) local Trie lookup + debounced remote geocoding
 */
export function LocationSelectorModal({
  isOpen,
  currentLocation,
  onSelect,
  onClose,
}: LocationSelectorModalProps) {
  const { query, setQuery, displayedList, loading, error, statusText } =
    useLocationSearch(isOpen);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const { dialogRef } = useAccessibleDialog({
    isOpen,
    onClose,
    initialFocusRef: searchInputRef,
  });

  const handleChoose = useCallback(
    (loc: LocationPoint) => {
      onSelect(loc);
      onClose();
    },
    [onClose, onSelect],
  );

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
              Search any city globally via Open-Meteo geocoding or choose a major Indian
              city.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close location selector"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 hover:text-slate-900"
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
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-600"
            />
            <input
              ref={searchInputRef}
              id="city-search-input"
              type="text"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search city (e.g. Jaipur, Lucknow, Bengaluru, London)..."
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-500 focus:border-teal-700"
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
              {statusText}
            </output>

            <ul
              aria-busy={loading}
              className="mt-2 max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200"
            >
              {displayedList.length === 0 && !loading ? (
                <li className="px-4 py-6 text-center text-sm text-slate-600">
                  No matching cities found for &ldquo;{query}&rdquo;. Try another
                  spelling.
                </li>
              ) : (
                displayedList.map((loc) => (
                  <LocationListItem
                    key={loc.id}
                    location={loc}
                    isActive={
                      Math.abs(loc.lat - currentLocation.lat) < 0.01 &&
                      Math.abs(loc.lon - currentLocation.lon) < 0.01
                    }
                    onChoose={handleChoose}
                  />
                ))
              )}
            </ul>
          </div>
        </div>
      </div>
    </dialog>
  );
}
