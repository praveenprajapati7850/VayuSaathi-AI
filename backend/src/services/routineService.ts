import {
  analyzeForecastActivityWindows,
  compareAllCommuteModes,
  PersonalizedPlanSchema,
  type AirQualitySnapshot,
  type HouseholdProfile,
  type RoutineGenerationResponse,
} from '@vayu/shared';
import {
  DEFAULT_MAX_CACHE_ENTRIES,
  InFlightCoalescer,
  LruTtlCache,
  type CacheStats,
} from '../data-structures';
import type { RoutineGenerator } from '../providers/types';
import { systemClock, type Clock } from '../utils/clock';
import { buildRoutineCacheKey } from './routineCacheKey';
import {
  buildGroundedFacts,
  extractValidAmbientPm25,
  sanitizeGeminiErrorReason,
} from './routineFacts';
import { buildDeterministicFallbackPlan } from './routineFallbackBuilder';
import { buildRoutinePrompt, ROUTINE_SYSTEM_INSTRUCTION } from './routinePromptBuilder';

const ROUTINE_CACHE_TTL_MS = 15 * 60 * 1000;
const DEFAULT_ROUTINE_TIMEOUT_MS = 25_000;

/** Service contract for personalized daily routine generation. */
export interface RoutineService {
  generateRoutine(
    snapshot: AirQualitySnapshot,
    profile: HouseholdProfile,
    options?: { readonly bypassCache?: boolean },
  ): Promise<RoutineGenerationResponse>;
  getCacheStats(): CacheStats;
  clearCache(): void;
}

/** Injectable dependencies for {@link createRoutineService}. */
export interface RoutineServiceDeps {
  readonly generator: RoutineGenerator;
  readonly clock?: Clock;
  readonly timeoutMs?: number;
  readonly cache?: LruTtlCache<string, RoutineGenerationResponse>;
}

export { buildRoutineCacheKey };

/**
 * Factory creating a fully isolated {@link RoutineService} backed by an injected
 * {@link RoutineGenerator}, bounded O(1) LRU+TTL cache, and O(1) `InFlightCoalescer`.
 *
 * @param deps - Routine generator provider, clock, timeout, and optional cache override.
 * @returns Configured {@link RoutineService}.
 */
export function createRoutineService(deps: RoutineServiceDeps): RoutineService {
  const clock = deps.clock ?? systemClock;
  const timeoutMs = deps.timeoutMs ?? DEFAULT_ROUTINE_TIMEOUT_MS;
  const cache =
    deps.cache ??
    new LruTtlCache<string, RoutineGenerationResponse>({
      maxEntries: DEFAULT_MAX_CACHE_ENTRIES,
      defaultTtlMs: ROUTINE_CACHE_TTL_MS,
      clock,
    });
  const coalescer = new InFlightCoalescer<string, RoutineGenerationResponse>();

  return {
    async generateRoutine(
      snapshot: AirQualitySnapshot,
      profile: HouseholdProfile,
      options: { readonly bypassCache?: boolean } = {},
    ): Promise<RoutineGenerationResponse> {
      const analysis = analyzeForecastActivityWindows(snapshot.hourlyForecast, {
        windowSizeHours: 2,
        sensitivityGroups: profile.sensitivityGroups,
      });
      const currentPm25 = extractValidAmbientPm25(snapshot);
      const commuteSummary = compareAllCommuteModes(
        profile.commuteDistanceKm,
        currentPm25,
      ).slice(0, 5);
      const groundedFacts = buildGroundedFacts(snapshot, analysis, currentPm25, clock);

      const cacheKey = buildRoutineCacheKey(snapshot, profile, deps.generator.modelName);
      if (!options.bypassCache) {
        const cached = cache.get(cacheKey);
        if (cached !== undefined) {
          return cached;
        }
      }

      if (!deps.generator.isConfigured) {
        return {
          plan: buildDeterministicFallbackPlan(snapshot, profile),
          generationMode: 'deterministic-fallback',
          modelUsed: null,
          fallbackReason:
            'AI personalization is not configured on this server; showing the deterministic forecast-grounded routine.',
          groundedFacts,
        };
      }

      const execute = async (): Promise<RoutineGenerationResponse> => {
        const prompt = buildRoutinePrompt({
          snapshot,
          profile,
          analysis,
          groundedFacts,
          commuteSummary,
          currentPm25,
        });

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        try {
          const rawText = await deps.generator.generateStructuredJson({
            prompt,
            systemInstruction: ROUTINE_SYSTEM_INSTRUCTION,
            abortSignal: controller.signal,
          });
          const trimmed = (rawText ?? '').trim();
          if (!trimmed) {
            throw new Error('Empty response body from Gemini');
          }

          const parsedJson: unknown = JSON.parse(trimmed);
          const validated = PersonalizedPlanSchema.safeParse(parsedJson);
          if (!validated.success) {
            return {
              plan: buildDeterministicFallbackPlan(snapshot, profile),
              generationMode: 'deterministic-fallback',
              modelUsed: deps.generator.modelName,
              fallbackReason:
                'AI response did not match the strict output schema; showing the validated deterministic forecast routine instead.',
              groundedFacts,
            };
          }

          const response: RoutineGenerationResponse = {
            plan: validated.data,
            generationMode: 'gemini-structured',
            modelUsed: deps.generator.modelName,
            groundedFacts,
          };

          if (!options.bypassCache) {
            cache.set(cacheKey, response);
          }
          return response;
        } catch (error) {
          return {
            plan: buildDeterministicFallbackPlan(snapshot, profile),
            generationMode: 'deterministic-fallback',
            modelUsed: deps.generator.modelName,
            fallbackReason: sanitizeGeminiErrorReason(error),
            groundedFacts,
          };
        } finally {
          clearTimeout(timer);
        }
      };

      if (options.bypassCache) {
        return execute();
      }
      return coalescer.run(cacheKey, execute);
    },

    getCacheStats(): CacheStats {
      return cache.getStats();
    },

    clearCache(): void {
      cache.clear();
    },
  };
}
