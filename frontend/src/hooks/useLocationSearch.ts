import { useEffect, useMemo, useState } from 'react';
import { PRESET_LOCATIONS, PrefixTrie, type LocationPoint } from '@vayu/shared';
import { searchLocationsApi } from '../services/apiClient';
import { useDebouncedValue } from './useDebouncedValue';

const SEARCH_DEBOUNCE_MS = 250;

function buildLocationTrie(items: readonly LocationPoint[]): PrefixTrie<LocationPoint> {
  const trie = new PrefixTrie<LocationPoint>();
  for (const loc of items) {
    const keys = loc.region ? [loc.name, loc.region] : [loc.name];
    trie.insert(keys, loc);
  }
  return trie;
}

function mergeUniqueLocations(
  primary: readonly LocationPoint[],
  secondary: readonly LocationPoint[],
): LocationPoint[] {
  const seen = new Set<string>();
  const merged: LocationPoint[] = [];
  for (const item of [...primary, ...secondary]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }
  return merged;
}

/** Return shape of {@link useLocationSearch}. */
export interface UseLocationSearchResult {
  query: string;
  setQuery: (next: string) => void;
  displayedList: readonly LocationPoint[];
  loading: boolean;
  error: string | null;
  statusText: string;
}

/**
 * Combines an in-memory `PrefixTrie` (O(m) instant preset filtering) with debounced
 * remote geocoding and `AbortController` cancellation while preserving offline presets.
 *
 * @param isOpen - Whether the location selector modal is currently open.
 * @returns Search query state, merged candidate list, loading/error state, and live status copy.
 * @complexity Time: O(m + r) local Trie prefix lookup + debounced remote fetch.
 */
export function useLocationSearch(isOpen: boolean): UseLocationSearchResult {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);
  const [remoteResults, setRemoteResults] = useState<LocationPoint[]>([]);
  const [presets, setPresets] = useState<readonly LocationPoint[]>(PRESET_LOCATIONS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const presetTrie = useMemo(() => buildLocationTrie(presets), [presets]);
  const trimmedQuery = query.trim();
  const localMatches = useMemo(
    () =>
      trimmedQuery.length >= 1 ? presetTrie.searchPrefix(trimmedQuery) : [...presets],
    [presetTrie, presets, trimmedQuery],
  );

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = debouncedQuery.trim();
    const controller = new AbortController();

    async function runSearch(): Promise<void> {
      setLoading(true);
      setError(null);
      try {
        const res = await searchLocationsApi(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setRemoteResults(res.results);
          if (res.presets.length > 0) setPresets(res.presets);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setRemoteResults([]);
        setError(
          err instanceof Error
            ? err.message
            : 'Location search is temporarily unavailable. Choose a preset city below.',
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void runSearch();
    return () => controller.abort();
  }, [isOpen, debouncedQuery]);

  const displayedList = useMemo(() => {
    if (trimmedQuery.length < 2) return localMatches;
    return mergeUniqueLocations(remoteResults, localMatches);
  }, [localMatches, remoteResults, trimmedQuery.length]);

  const statusText =
    trimmedQuery.length >= 2
      ? loading
        ? 'Searching locations...'
        : `${displayedList.length} matching location${displayedList.length === 1 ? '' : 's'}`
      : 'Major Indian Cities';

  return { query, setQuery, displayedList, loading, error, statusText };
}
