import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { RoutineGenerator, RoutineGeneratorRequest } from './types';

/** Default Gemini model identifier used for structured routine generation. */
export const DEFAULT_GEMINI_MODEL_NAME = 'gemini-4-hydrogen';
const DEFAULT_HTTP_TIMEOUT_MS = 25_000;

/** Strict Gemini JSON response schema aligned with `PersonalizedPlanSchema`. */
export const GEMINI_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    headline: { type: Type.STRING },
    language: { type: Type.STRING, enum: ['en', 'hi', 'mr', 'ta', 'bn'] },
    cautionNotice: { type: Type.STRING },
    whyThisWhyNowCards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          actionTitle: { type: Type.STRING },
          whyThis: { type: Type.STRING },
          whyNow: { type: Type.STRING },
          whatIsImpact: { type: Type.STRING },
          evidenceBasis: { type: Type.STRING },
          householdFit: { type: Type.STRING },
          assumptions: { type: Type.STRING },
          confidenceLevel: { type: Type.STRING, enum: ['High', 'Moderate', 'Low'] },
          limitations: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
        },
        required: [
          'id',
          'actionTitle',
          'whyThis',
          'whyNow',
          'whatIsImpact',
          'evidenceBasis',
          'householdFit',
          'assumptions',
          'confidenceLevel',
          'limitations',
          'priority',
        ],
      },
    },
    scheduleSlots: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          timeWindow: { type: Type.STRING },
          activity: { type: Type.STRING },
          guidance: { type: Type.STRING },
          exposureNote: { type: Type.STRING },
          indoorOutdoor: { type: Type.STRING, enum: ['Indoor', 'Outdoor', 'Transit'] },
        },
        required: ['timeWindow', 'activity', 'guidance', 'exposureNote', 'indoorOutdoor'],
      },
    },
    indoorPriorityTip: { type: Type.STRING },
    commutePriorityTip: { type: Type.STRING },
  },
  required: [
    'headline',
    'language',
    'cautionNotice',
    'whyThisWhyNowCards',
    'scheduleSlots',
    'indoorPriorityTip',
    'commutePriorityTip',
  ],
};

/** Configuration options for {@link createGeminiRoutineGenerator}. */
export interface GeminiProviderOptions {
  readonly apiKey: string | null;
  readonly modelName?: string;
  readonly timeoutMs?: number;
}

/**
 * Creates a Gemini routine generator backed by the official `@google/genai` SDK.
 * Accepts `apiKey` explicitly from validated config (never reading `process.env` directly).
 *
 * @param options - Server API key, model name, and HTTP timeout in ms.
 * @returns {@link RoutineGenerator} implementation.
 */
export function createGeminiRoutineGenerator(
  options: GeminiProviderOptions,
): RoutineGenerator {
  const modelName = options.modelName ?? DEFAULT_GEMINI_MODEL_NAME;
  const timeoutMs = options.timeoutMs ?? DEFAULT_HTTP_TIMEOUT_MS;
  const client =
    options.apiKey !== null
      ? new GoogleGenAI({
          apiKey: options.apiKey,
          httpOptions: {
            timeout: timeoutMs,
            headers: { 'User-Agent': 'aistudio-build' },
          },
        })
      : null;

  return {
    isConfigured: client !== null,
    modelName,

    async generateStructuredJson(
      request: RoutineGeneratorRequest,
    ): Promise<string | undefined> {
      if (client === null) {
        return undefined;
      }

      const response = await client.models.generateContent({
        model: modelName,
        contents: request.prompt,
        config: {
          systemInstruction: request.systemInstruction,
          abortSignal: request.abortSignal,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: GEMINI_RESPONSE_SCHEMA,
        },
      });
      return response.text;
    },
  };
}
