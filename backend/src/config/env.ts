import { z } from 'zod';

const MAX_TRUST_PROXY_HOPS = 5;
const DEFAULT_PORT = 3000;
const PLACEHOLDER_GEMINI_KEY = 'MY_GEMINI_API_KEY';
const PLACEHOLDER_APP_URL = 'MY_APP_URL';

/** Validated server runtime configuration parsed strictly at startup. */
export interface BackendEnvConfig {
  readonly nodeEnv: 'development' | 'production' | 'test';
  readonly isProduction: boolean;
  readonly isVercel: boolean;
  readonly port: number;
  readonly logLevel: 'debug' | 'info' | 'warn' | 'error';
  readonly geminiApiKey: string | null;
  readonly openAqApiKey: string | null;
  readonly appUrl: string | null;
  readonly allowedOriginsRaw: string | null;
  readonly vercelUrlOrigin: string | null;
  readonly vercelProdOrigin: string | null;
  readonly trustProxy: boolean | number;
}

const RawEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).optional(),
  PORT: z.coerce.number().int().min(1).max(65535).optional(),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).optional(),
  GEMINI_API_KEY: z.string().optional(),
  OPENAQ_API_KEY: z.string().optional(),
  APP_URL: z.string().optional(),
  ALLOWED_ORIGINS: z.string().optional(),
  TRUST_PROXY: z.string().optional(),
  VERCEL: z.string().optional(),
  VERCEL_URL: z.string().optional(),
  VERCEL_PROJECT_PRODUCTION_URL: z.string().optional(),
  K_SERVICE: z.string().optional(),
});

/**
 * Resolves Express's `trust proxy` setting explicitly from environment values.
 * Defaults to `false` locally so spoofed `X-Forwarded-For` headers cannot bypass rate limits.
 *
 * @param raw - Environment map containing optional `TRUST_PROXY`, `VERCEL`, `K_SERVICE`, and `APP_URL`.
 * @returns Boolean or bounded hop count (1–5).
 * @complexity Time: O(1), Space: O(1).
 */
export function resolveTrustProxySetting(
  raw: Readonly<Record<string, string | undefined>>,
): boolean | number {
  const explicit = raw.TRUST_PROXY?.trim().toLowerCase();
  if (explicit === '0' || explicit === 'false') return false;
  if (explicit === 'true') return 1;
  if (explicit !== undefined && /^\d+$/.test(explicit)) {
    const hops = Number(explicit);
    return hops > 0 ? Math.min(hops, MAX_TRUST_PROXY_HOPS) : false;
  }

  const appUrl = raw.APP_URL?.trim();
  const hasManagedProxy = Boolean(
    raw.VERCEL === '1' ||
    raw.K_SERVICE ||
    (appUrl && appUrl !== PLACEHOLDER_APP_URL && appUrl.startsWith('https://')),
  );
  return hasManagedProxy ? 1 : false;
}

function cleanOptionalSecret(
  value: string | undefined,
  placeholder?: string,
): string | null {
  const trimmed = value?.trim();
  if (!trimmed || (placeholder !== undefined && trimmed === placeholder)) {
    return null;
  }
  return trimmed;
}

/**
 * Validates and normalizes process environment variables into a frozen {@link BackendEnvConfig}.
 * Throws an actionable startup error when invalid configuration values are provided.
 *
 * @param rawEnv - Source environment record (defaults to `process.env`).
 * @returns Frozen, typed {@link BackendEnvConfig}.
 * @complexity Time: O(1), Space: O(1).
 */
export function loadEnvConfig(
  rawEnv: Readonly<Record<string, string | undefined>> = process.env,
): BackendEnvConfig {
  const parsed = RawEnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid backend environment configuration: ${details}`);
  }

  const data = parsed.data;
  const nodeEnv = data.NODE_ENV ?? 'development';
  const isVercel = data.VERCEL === '1';
  const isProduction = nodeEnv === 'production' || isVercel;

  return Object.freeze({
    nodeEnv,
    isProduction,
    isVercel,
    port: data.PORT ?? DEFAULT_PORT,
    logLevel: data.LOG_LEVEL ?? 'info',
    geminiApiKey: cleanOptionalSecret(data.GEMINI_API_KEY, PLACEHOLDER_GEMINI_KEY),
    openAqApiKey: cleanOptionalSecret(data.OPENAQ_API_KEY),
    appUrl: cleanOptionalSecret(data.APP_URL, PLACEHOLDER_APP_URL),
    allowedOriginsRaw: cleanOptionalSecret(data.ALLOWED_ORIGINS),
    vercelUrlOrigin: data.VERCEL_URL ? `https://${data.VERCEL_URL.trim()}` : null,
    vercelProdOrigin: data.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${data.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
      : null,
    trustProxy: resolveTrustProxySetting(rawEnv),
  });
}
