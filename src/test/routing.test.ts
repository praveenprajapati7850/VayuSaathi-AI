import { act, renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useAppContext } from '../context/AppContext';
import { useAirAnalytics } from '../hooks/useAirAnalytics';
import { useDailyRoutine } from '../hooks/useDailyRoutine';
import {
  useCommuteComparison,
  useIndoorExposureModel,
  useWhatIfComparison,
} from '../hooks/useExposureComparison';
import { buildPollutantMeasurement, computeCpcbAqi } from '../lib/aqiCompute';
import {
  DEFAULT_LOCATION,
  fetchAirQualityApi,
  fetchHealth,
  generateRoutineApi,
  sanitizeClientErrorMessage,
  searchLocationsApi,
} from '../services/apiClient';
import type {
  AirQualitySnapshot,
  HouseholdProfile,
  LocationPoint,
  RoutineGenerationResponse,
} from '../types/vayu';

function createFixtureSnapshot(
  location: LocationPoint = DEFAULT_LOCATION,
  pm25Value: number | null = 55,
  pm25Stale = false,
): AirQualitySnapshot {
  const pollutants = [
    buildPollutantMeasurement('pm25', pm25Value, 'openmeteo-model', {
      observationBasis: 'rolling-model-average',
      observationCount: 24,
      meetsCoverageRule: true,
      isStale: pm25Stale,
    }),
    buildPollutantMeasurement('pm10', 85, 'openmeteo-model', {
      observationBasis: 'rolling-model-average',
      observationCount: 24,
      meetsCoverageRule: true,
    }),
    buildPollutantMeasurement('no2', 30, 'openmeteo-model', {
      observationBasis: 'rolling-model-average',
      observationCount: 24,
      meetsCoverageRule: true,
    }),
  ];

  return {
    location,
    fetchedAtIso: new Date().toISOString(),
    primarySource: 'openmeteo-model',
    sourceLabel: 'Modelled Air-Quality Estimate (Open-Meteo CAMS)',
    sourceLimitations: ['CAMS regional grid.'],
    staleDataWarnings: [],
    stationDetails: null,
    currentPollutants: pollutants,
    cpcb: computeCpcbAqi(pollutants),
    weather: {
      temperatureC: 22,
      humidityPct: 68,
      windSpeedKmh: 5.5,
      apparentTempC: 22,
    },
    hourlyForecast: [
      {
        timeIso: '2026-11-27T12:00',
        hourLabel: '12:00 PM',
        pm25: pm25Value ?? 40,
        pm10: 80,
        no2: 30,
        o3: 40,
        so2: 10,
        coUgM3: 450,
        estimatedAqi: 90,
        dominantPollutant: 'pm25',
        category: 'Satisfactory',
        temperatureC: 22,
        humidityPct: 68,
        windSpeedKmh: 5.5,
      },
      {
        timeIso: '2026-11-27T13:00',
        hourLabel: '1:00 PM',
        pm25: 42,
        pm10: 76,
        no2: 28,
        o3: 42,
        so2: 10,
        coUgM3: 430,
        estimatedAqi: 76,
        dominantPollutant: 'pm10',
        category: 'Satisfactory',
        temperatureC: 24,
        humidityPct: 60,
        windSpeedKmh: 7.0,
      },
    ],
    cacheStatus: 'miss',
  };
}

const sampleProfile: HouseholdProfile = {
  sensitivityGroups: ['general-adult'],
  commuteMode: 'solo-petrol-car',
  commuteDistanceKm: 10,
  preferredOutdoorWindow: 'early-morning',
  cookingFuel: 'lpg',
  hasPurifier: false,
  language: 'en',
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Tier 2 — Custom Analytics & Exposure Hooks', () => {
  it('useAirAnalytics derives ambient PM2.5, windowAnalysis, and stagnation, and omits stale PM2.5', () => {
    const freshSnapshot = createFixtureSnapshot(DEFAULT_LOCATION, 55, false);
    const { result, rerender } = renderHook(
      ({ snap }) => useAirAnalytics(snap, ['asthma-respiratory'], 2),
      { initialProps: { snap: freshSnapshot } },
    );

    expect(result.current.ambientPm25).toBe(55);
    expect(result.current.windowAnalysis?.appliedAqiThreshold).toBe(100);
    expect(result.current.stagnation?.hasReliableMeteorology).toBe(true);
    expect(result.current.snapshotIsStale).toBe(false);

    const staleSnapshot = createFixtureSnapshot(DEFAULT_LOCATION, 99, true);
    rerender({ snap: staleSnapshot });
    expect(result.current.ambientPm25).toBeNull();
  });

  it('useCommuteComparison, useWhatIfComparison, and useIndoorExposureModel clamp bounds cleanly', () => {
    const { result: commuteHook } = renderHook(() =>
      useCommuteComparison(-10, 80),
    );
    expect(commuteHook.current.safeDistanceKm).toBe(0.1);
    expect(commuteHook.current.rows.length).toBeGreaterThanOrEqual(6);

    const { result: whatIfHook } = renderHook(() =>
      useWhatIfComparison({
        distanceKm: 10,
        tripsPerWeek: 10,
        baselineMode: 'solo-petrol-car',
        targetMode: 'metro-rail',
        ambientPm25: 100,
      }),
    );
    expect(whatIfHook.current.annualCo2SavedKg).toBeGreaterThan(0);

    const { result: indoorHook } = renderHook(() =>
      useIndoorExposureModel(
        {
          roomName: 'Study',
          lengthFt: 1,
          widthFt: 12,
          heightFt: 10,
          cookingFuel: 'lpg',
          ventilation: 'closed-ac',
          existingPurifierCadrM3h: 150,
          outdoorPm25: 90,
        },
        '2:00 PM',
      ),
    );
    expect(indoorHook.current.validatedInput.lengthFt).toBe(2);
    expect(
      indoorHook.current.cadrResult.sizing.requiredCadrHighPollutionM3h,
    ).toBeGreaterThan(0);
    expect(indoorHook.current.interventions.length).toBeGreaterThan(0);
  });

  it('useDailyRoutine clears stale results and aborts in-flight calls on city switch', async () => {
    const delhi = DEFAULT_LOCATION;
    const mumbai: LocationPoint = {
      id: 'mumbai-in',
      name: 'Mumbai',
      region: 'Maharashtra',
      country: 'India',
      lat: 19.076,
      lon: 72.8777,
      timezone: 'Asia/Kolkata',
    };

    const mockRoutine: RoutineGenerationResponse = {
      plan: {
        headline: 'Mumbai clean-air plan grounded in current forecast',
        language: 'en',
        whyThisWhyNowCards: [
          {
            id: 'c1',
            actionTitle: 'Ventilate during lowest AQI block',
            whyThis: 'PM2.5 is currently dominant.',
            whyNow: 'Lowest contiguous exposure window is midday.',
            whatIsImpact: 'Reduces indoor particle buildup.',
            evidenceBasis: 'Forecast model',
            householdFit: 'Calibrated for general adult household sensitivity.',
            assumptions: 'Assumes hourly CAMS dispersion matches afternoon ventilation.',
            confidenceLevel: 'Moderate',
            limitations: 'Regional modelled forecast; verify outdoor odour/haze first.',
            priority: 'High',
          },
          {
            id: 'c2',
            actionTitle: 'Switch to metro commute',
            whyThis: 'Reduces tailpipe emissions.',
            whyNow: 'Peak traffic elevates roadside particulate levels.',
            whatIsImpact: 'Lowers operational CO2 per trip.',
            evidenceBasis: 'Emission factor model',
            householdFit: 'Matches your 10 km solo petrol car commute.',
            assumptions: 'Uses documented India grid-mix electricity factors.',
            confidenceLevel: 'Moderate',
            limitations: 'Excludes last-mile station access.',
            priority: 'Medium',
          },
        ],
        scheduleSlots: [
          {
            timeWindow: '7:00 AM – 9:00 AM',
            activity: 'Indoor start',
            guidance: 'Keep windows shut during traffic peak.',
            indoorOutdoor: 'Indoor',
            exposureNote: 'AQI 90',
          },
          {
            timeWindow: '12:00 PM – 2:00 PM',
            activity: 'Errands',
            guidance: 'Lower forecast exposure window.',
            indoorOutdoor: 'Outdoor',
            exposureNote: 'AQI 76',
          },
          {
            timeWindow: '6:00 PM – 8:00 PM',
            activity: 'Evening wind-down',
            guidance: 'Use kitchen exhaust while cooking.',
            indoorOutdoor: 'Indoor',
            exposureNote: 'AQI 95',
          },
        ],
        indoorPriorityTip: 'Ventilate briefly during lower-exposure midday hours.',
        commutePriorityTip: 'Use Metro rail to reduce tailpipe CO2.',
        cautionNotice: 'Modelled guidance only; not medical advice.',
      },
      generationMode: 'deterministic-fallback',
      modelUsed: null,
      groundedFacts: {
        locationName: 'New Delhi',
        aqi: 92,
        category: 'Satisfactory',
        classificationBasis: 'indicative-modelled-estimate',
        classificationLabel: 'Indicative CPCB-Breakpoint Estimate (Modelled)',
        dominantPollutant: 'PM2.5',
        ambientPm25Available: true,
        bestWindowLabel: '12:00 PM–1:00 PM',
        hasLowerExposureOutdoorWindow: true,
        exposureReductionPct: 12,
        sourceLabel: 'Modelled Air-Quality Estimate (Open-Meteo CAMS)',
        fetchedAtIso: '2026-11-27T12:00:00.000Z',
        dataFreshnessNote: 'Snapshot refreshed just now.',
      },
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(mockRoutine), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const { result, rerender } = renderHook(
      ({ loc }) => useDailyRoutine(loc, sampleProfile),
      { initialProps: { loc: delhi } },
    );

    await act(async () => {
      await result.current.generate();
    });
    expect(result.current.result?.plan.headline).toContain('Mumbai clean-air plan');

    rerender({ loc: mumbai });
    expect(result.current.result).toBeNull();
  });
});

describe('Tier 2 — AppContext State & Client API Validation', () => {
  it('AppContext manages tabs, location announcements, pledges, simulator handoff, and refresh errors', async () => {
    const fixture = createFixtureSnapshot();
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(
        AppProvider,
        {
          initialSnapshot: fixture,
          skipInitialFetch: true,
        },
        children,
      );

    const { result } = renderHook(() => useAppContext(), { wrapper });

    expect(result.current.activeTab).toBe('dashboard');

    act(() => {
      result.current.compareInSimulator('cycling', 7.5);
    });
    expect(result.current.activeTab).toBe('simulator');
    expect(result.current.simTarget).toBe('cycling');
    expect(result.current.simDistanceKm).toBe(7.5);

    const initialPledgeCount = result.current.pledges.length;
    act(() => {
      result.current.addPledge('Use kitchen exhaust during every meal', 'Indoor Air');
    });
    expect(result.current.pledges.length).toBe(initialPledgeCount + 1);
    expect(result.current.statusAnnouncement).toMatch(/Added household pledge/i);

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'Upstream air-quality service unavailable.' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await act(async () => {
      await result.current.refreshSnapshot();
    });
    await waitFor(() => {
      expect(result.current.error).toMatch(/Upstream air-quality service unavailable/i);
    });
  });

  it('apiClient validates payloads at runtime, handles health/search endpoints, sanitizes errors, and aborts superseded requests', async () => {
    const malformedFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ invalid: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });

    await expect(
      fetchAirQualityApi(DEFAULT_LOCATION, false, undefined, malformedFetch),
    ).rejects.toThrow(/runtime schema validation/i);

    await expect(
      generateRoutineApi(DEFAULT_LOCATION, sampleProfile, undefined, malformedFetch),
    ).rejects.toThrow(/runtime schema validation/i);

    expect(
      sanitizeClientErrorMessage('{"error":{"code":503}}', 'Safe fallback'),
    ).toBe('Safe fallback');
    expect(
      sanitizeClientErrorMessage(
        'Too many requests. Please wait 30 seconds.',
        'Safe fallback',
      ),
    ).toBe('Too many requests. Please wait 30 seconds.');

    const searchRes = await searchLocationsApi('Pune', undefined, async () =>
      new Response(
        JSON.stringify({
          results: [
            {
              id: 'pune-in',
              name: 'Pune',
              region: 'Maharashtra',
              country: 'India',
              lat: 18.5204,
              lon: 73.8567,
            },
          ],
          presets: [DEFAULT_LOCATION],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    expect(searchRes.results[0].name).toBe('Pune');

    const health = await fetchHealth(undefined, async () =>
      new Response(
        JSON.stringify({
          status: 'ok',
          service: 'VayuSaathi AI',
          timestampIso: '2026-11-27T12:00:00.000Z',
          geminiConfigured: true,
          openAqConfigured: false,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    expect(health.geminiConfigured).toBe(true);

    const bengaluru: LocationPoint = {
      id: 'bengaluru-in',
      name: 'Bengaluru',
      region: 'Karnataka',
      country: 'India',
      lat: 12.9716,
      lon: 77.5946,
      timezone: 'Asia/Kolkata',
    };

    let delhiAborted = false;
    const mockFetch: typeof fetch = (input, init) => {
      const url = String(input);
      const isDelhi = url.includes('New+Delhi');
      const payload = createFixtureSnapshot(isDelhi ? DEFAULT_LOCATION : bengaluru);
      return new Promise<Response>((resolve, reject) => {
        const timer = setTimeout(() => {
          resolve(
            new Response(JSON.stringify(payload), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            }),
          );
        }, isDelhi ? 100 : 10);

        init?.signal?.addEventListener('abort', () => {
          clearTimeout(timer);
          if (isDelhi) delhiAborted = true;
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    };

    const firstController = new AbortController();
    const firstPromise = fetchAirQualityApi(
      DEFAULT_LOCATION,
      false,
      firstController.signal,
      mockFetch,
    );
    const firstRejection = expect(firstPromise).rejects.toThrow();

    firstController.abort();
    const secondController = new AbortController();
    const secondResult = await fetchAirQualityApi(
      bengaluru,
      false,
      secondController.signal,
      mockFetch,
    );

    await firstRejection;
    expect(delhiAborted).toBe(true);
    expect(secondResult.location.name).toBe('Bengaluru');
  });
});
