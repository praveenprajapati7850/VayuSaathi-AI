import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  analyzeForecastActivityWindows,
  compareAllCommuteModes,
} from '../../src/lib/aqiCompute';
import {
  PersonalizedPlanSchema,
  type AirQualitySnapshot,
  type HouseholdProfile,
  type RoutineGenerationResponse,
} from '../../src/types/vayu';
import {
  buildSha256CacheKey,
  DEFAULT_MAX_CACHE_ENTRIES,
  LruTtlCache,
} from '../cache/lruTtlCache';
import { sanitizeFreeText } from '../middleware/validators';
import {
  buildDeterministicFallbackPlan,
  sanitizeGeminiErrorReason,
} from './routine/fallbackBuilder';
import {
  buildGroundedFacts,
  buildRoutinePrompt,
  extractValidAmbientPm25,
  GEMINI_RESPONSE_SCHEMA,
  ROUTINE_SYSTEM_INSTRUCTION,
} from './routine/promptBuilder';

export { buildDeterministicFallbackPlan, sanitizeGeminiErrorReason };

const MODEL_NAME = 'gemini-4-hydrogen';
const DEFAULT_GEMINI_TIMEOUT_MS = 25_000;

const routineResponseCache = new LruTtlCache<RoutineGenerationResponse>({
  maxEntries: DEFAULT_MAX_CACHE_ENTRIES,
  defaultTtlMs: 15 * 60 * 1000, // 15 minutes
});

/**
 * Builds a deterministic, privacy-preserving SHA-256 cache key incorporating every input
 * that affects personalized routine output without storing raw household context in keys.
 */
export function buildRoutineCacheKey(
  snapshot: AirQualitySnapshot,
  profile: HouseholdProfile,
): string {
  const sanitizedNote = sanitizeFreeText(profile.customContext, 200);
  const pollutantFingerprint = snapshot.currentPollutants.map((p) => ({
    key: p.key,
    value: p.value,
    basis: p.observationBasis,
    stale: p.isStale ?? false,
  }));
  const forecastFingerprint = snapshot.hourlyForecast.slice(0, 24).map((h) => ({
    t: h.timeIso,
    aqi: h.estimatedAqi,
    pm25: h.pm25,
    dom: h.dominantPollutant,
  }));

  return buildSha256CacheKey('gemini-routine', {
    model: MODEL_NAME,
    location: {
      lat: snapshot.location.lat.toFixed(3),
      lon: snapshot.location.lon.toFixed(3),
      name: snapshot.location.name,
    },
    cpcbAqi: snapshot.cpcb.aqi,
    cpcbCategory: snapshot.cpcb.category,
    classificationBasis: snapshot.cpcb.classificationBasis,
    pollutantFingerprint,
    forecastFingerprint,
    profile: {
      sensitivityGroups: [...profile.sensitivityGroups].sort(),
      commuteMode: profile.commuteMode,
      commuteDistanceKm: profile.commuteDistanceKm,
      preferredOutdoorWindow: profile.preferredOutdoorWindow,
      cookingFuel: profile.cookingFuel,
      hasPurifier: profile.hasPurifier,
      language: profile.language,
      customContext: sanitizedNote,
    },
  });
}

export function getRoutineCacheStats() {
  return routineResponseCache.getStats();
}

export function clearRoutineCache(): void {
  routineResponseCache.clear();
}

export interface GeminiExecutionDeps {
  generateText?: (args: {
    model: string;
    prompt: string;
    systemInstruction: string;
    abortSignal: AbortSignal;
  }) => Promise<string | undefined>;
  timeoutMs?: number;
  bypassCache?: boolean;
}

function getGeminiClient(timeoutMs: number): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: timeoutMs,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function generatePersonalizedRoutine(
  snapshot: AirQualitySnapshot,
  profile: HouseholdProfile,
  deps?: GeminiExecutionDeps,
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
  const groundedFacts = buildGroundedFacts(snapshot, analysis, currentPm25);

  const cacheKey = buildRoutineCacheKey(snapshot, profile);
  if (!deps?.bypassCache) {
    const cachedResponse = routineResponseCache.get(cacheKey);
    if (cachedResponse) {
      return cachedResponse;
    }
  }

  const timeoutMs = deps?.timeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS;
  const ai = deps?.generateText ? null : getGeminiClient(timeoutMs);

  if (!deps?.generateText && !ai) {
    return {
      plan: buildDeterministicFallbackPlan(snapshot, profile),
      generationMode: 'deterministic-fallback',
      modelUsed: null,
      fallbackReason:
        'AI personalization is not configured on this server; showing the deterministic forecast-grounded routine.',
      groundedFacts,
    };
  }

  const prompt = buildRoutinePrompt({
    snapshot,
    profile,
    analysis,
    groundedFacts,
    commuteSummary,
    currentPm25,
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let rawText: string | undefined;

    if (deps?.generateText) {
      rawText = await deps.generateText({
        model: MODEL_NAME,
        prompt,
        systemInstruction: ROUTINE_SYSTEM_INSTRUCTION,
        abortSignal: controller.signal,
      });
    } else if (ai) {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction: ROUTINE_SYSTEM_INSTRUCTION,
          abortSignal: controller.signal,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: GEMINI_RESPONSE_SCHEMA,
        },
      });
      rawText = response.text;
    }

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
        modelUsed: MODEL_NAME,
        fallbackReason:
          'AI response did not match the strict output schema; showing the validated deterministic forecast routine instead.',
        groundedFacts,
      };
    }

    const structuredResponse: RoutineGenerationResponse = {
      plan: validated.data,
      generationMode: 'gemini-structured',
      modelUsed: MODEL_NAME,
      groundedFacts,
    };

    if (!deps?.bypassCache) {
      routineResponseCache.set(cacheKey, structuredResponse);
    }

    return structuredResponse;
  } catch (err) {
    return {
      plan: buildDeterministicFallbackPlan(snapshot, profile),
      generationMode: 'deterministic-fallback',
      modelUsed: MODEL_NAME,
      fallbackReason: sanitizeGeminiErrorReason(err),
      groundedFacts,
    };
  } finally {
    clearTimeout(timeout);
  }
}
