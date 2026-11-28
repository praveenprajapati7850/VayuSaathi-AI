import type { AirQualitySnapshot, LocationPoint } from '@vayu/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchAirQualityApi } from '@/services/apiClient';

function formatLoadedAnnouncement(data: AirQualitySnapshot): string {
  const indexSummary =
    data.cpcb.aqi !== null
      ? `AQI ${data.cpcb.aqi}, ${data.cpcb.category}`
      : data.cpcb.category;
  return `Loaded ${data.location.name} air quality: ${indexSummary}.`;
}

/** Options configuring {@link useAirQualitySnapshot}. */
export interface UseAirQualitySnapshotOptions {
  readonly location: LocationPoint;
  readonly initialSnapshot: AirQualitySnapshot | null;
  readonly skipInitialFetch: boolean;
  readonly onAnnounce: (message: string) => void;
}

/** Return contract of {@link useAirQualitySnapshot}. */
export interface UseAirQualitySnapshotResult {
  readonly snapshot: AirQualitySnapshot | null;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly beginLocationTransition: () => void;
  readonly refreshSnapshot: (bypassCache?: boolean) => Promise<void>;
}

/**
 * Manages live air-quality snapshot fetching with `AbortController` cancellation on
 * superseded requests and monotonic sequence guards preventing stale responses from
 * overwriting newer city data.
 *
 * @param options - Active city, optional hydrated snapshot, skip flag, and live announcer.
 * @returns Snapshot state and refresh helpers.
 */
export function useAirQualitySnapshot({
  location,
  initialSnapshot,
  skipInitialFetch,
  onAnnounce,
}: UseAirQualitySnapshotOptions): UseAirQualitySnapshotResult {
  const [snapshot, setSnapshot] = useState<AirQualitySnapshot | null>(initialSnapshot);
  const [isLoading, setIsLoading] = useState<boolean>(
    !skipInitialFetch && initialSnapshot === null,
  );
  const [error, setError] = useState<string | null>(null);

  const activeRequestRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const executeFetch = useCallback(
    (
      targetLocation: LocationPoint,
      bypassCache: boolean,
    ): { controller: AbortController; promise: Promise<void> } => {
      activeRequestRef.current?.abort();
      const controller = new AbortController();
      activeRequestRef.current = controller;
      const requestId = ++requestSeqRef.current;

      const promise = fetchAirQualityApi(targetLocation, bypassCache, controller.signal)
        .then((data) => {
          if (controller.signal.aborted || requestId !== requestSeqRef.current) return;
          setSnapshot(data);
          setError(null);
          setIsLoading(false);
          onAnnounce(formatLoadedAnnouncement(data));
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted || requestId !== requestSeqRef.current) return;
          const message =
            err instanceof Error
              ? err.message
              : 'Unable to reach air-quality forecast service.';
          setError(message);
          setIsLoading(false);
          onAnnounce(`Air quality update failed: ${message}`);
        });

      return { controller, promise };
    },
    [onAnnounce],
  );

  useEffect(() => {
    if (skipInitialFetch) return;
    const { controller } = executeFetch(location, false);
    return () => {
      controller.abort();
    };
  }, [executeFetch, location, skipInitialFetch]);

  const beginLocationTransition = useCallback(() => {
    setIsLoading(true);
    setError(null);
  }, []);

  const refreshSnapshot = useCallback(
    async (bypassCache = true) => {
      setIsLoading(true);
      setError(null);
      const { promise } = executeFetch(location, bypassCache);
      await promise;
    },
    [executeFetch, location],
  );

  return {
    snapshot,
    isLoading,
    error,
    beginLocationTransition,
    refreshSnapshot,
  };
}
