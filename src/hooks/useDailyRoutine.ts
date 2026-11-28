import { useCallback, useEffect, useRef, useState } from 'react';
import { generateRoutineApi } from '../services/apiClient';
import type {
  HouseholdProfile,
  LocationPoint,
  RoutineGenerationResponse,
} from '../types/vayu';

export interface DailyRoutineState {
  result: RoutineGenerationResponse | null;
  loading: boolean;
  error: string | null;
  generate: () => Promise<void>;
  reset: () => void;
}

interface ScopedRoutineState {
  locationKey: string;
  result: RoutineGenerationResponse | null;
  loading: boolean;
  error: string | null;
}

/**
 * Custom hook managing AbortController-safe daily routine generation and automatic
 * stale-plan invalidation whenever the active city changes without synchronous setState in effects.
 */
export function useDailyRoutine(
  location: LocationPoint,
  profile: HouseholdProfile,
  onStatusMessage?: (msg: string) => void,
): DailyRoutineState {
  const locationKey = `${location.id}:${location.lat}:${location.lon}`;

  const [state, setState] = useState<ScopedRoutineState>({
    locationKey,
    result: null,
    loading: false,
    error: null,
  });

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const activeKey = locationKey;
    return () => {
      if (activeKey) {
        abortControllerRef.current?.abort();
        abortControllerRef.current = null;
      }
    };
  }, [locationKey]);

  const reset = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setState({
      locationKey,
      result: null,
      loading: false,
      error: null,
    });
  }, [locationKey]);

  const generate = useCallback(async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setState({
      locationKey,
      result: null,
      loading: true,
      error: null,
    });

    try {
      const response = await generateRoutineApi(
        location,
        profile,
        controller.signal,
      );
      if (!controller.signal.aborted) {
        setState({
          locationKey,
          result: response,
          loading: false,
          error: null,
        });
        onStatusMessage?.(
          `Generated personalized routine for ${response.groundedFacts.locationName}.`,
        );
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      const msg =
        err instanceof Error ? err.message : 'Unable to generate daily routine.';
      setState({
        locationKey,
        result: null,
        loading: false,
        error: msg,
      });
      onStatusMessage?.(`Routine generation failed: ${msg}`);
    }
  }, [location, locationKey, profile, onStatusMessage]);

  const isCurrentLocation = state.locationKey === locationKey;

  return {
    result: isCurrentLocation ? state.result : null,
    loading: isCurrentLocation ? state.loading : false,
    error: isCurrentLocation ? state.error : null,
    generate,
    reset,
  };
}
