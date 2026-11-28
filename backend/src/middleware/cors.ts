import type { NextFunction, Request, Response } from 'express';

/**
 * Normalizes and validates an exact HTTP/HTTPS origin string (scheme + host + optional port).
 * Rejects wildcards, non-HTTP(S) schemes, embedded credentials, and non-root paths.
 *
 * @param rawOrigin - Candidate origin header or config entry.
 * @returns Canonical `origin` string or `null` if invalid.
 * @complexity Time: O(1), Space: O(1).
 */
export function normalizeExactOrigin(rawOrigin: string): string | null {
  const trimmed = rawOrigin.trim();
  if (!trimmed || trimmed.includes('*')) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if ((parsed.pathname && parsed.pathname !== '/') || parsed.search || parsed.hash) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Parses comma-separated origin lists into a deduplicated array of validated exact origins.
 *
 * @param rawInputs - Environment strings or explicit origins.
 * @returns Deduplicated valid exact origins.
 * @complexity Time: O(k), Space: O(k).
 */
export function parseAllowedOrigins(
  rawInputs: readonly (string | null | undefined)[],
): string[] {
  const result = new Set<string>();
  for (const raw of rawInputs) {
    if (!raw) continue;
    for (const candidate of raw.split(',')) {
      const normalized = normalizeExactOrigin(candidate);
      if (normalized !== null) {
        result.add(normalized);
      }
    }
  }
  return [...result];
}

/**
 * Strict exact-origin CORS middleware permitting only configured allowlist origins or
 * the authoritative `Host` header (never trusting client-spoofable `X-Forwarded-Host`).
 *
 * @param allowedOrigins - Explicitly permitted exact origins.
 * @returns Express CORS middleware.
 */
export function createCorsMiddleware(allowedOrigins: readonly string[]) {
  const normalizedSet = new Set(parseAllowedOrigins(allowedOrigins));

  return (req: Request, res: Response, next: NextFunction): void => {
    const originHeader = req.headers.origin;
    if (!originHeader) {
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
      return;
    }

    const cleanOrigin = normalizeExactOrigin(originHeader);
    if (cleanOrigin === null) {
      res.status(403).json({ error: 'Malformed or unsupported Origin header.' });
      return;
    }

    const hostHeader =
      typeof req.headers.host === 'string' ? req.headers.host.trim() : '';
    const isSameOrigin =
      hostHeader.length > 0 &&
      !hostHeader.includes(',') &&
      !/\s/.test(hostHeader) &&
      (cleanOrigin === `https://${hostHeader}` || cleanOrigin === `http://${hostHeader}`);

    if (isSameOrigin || normalizedSet.has(cleanOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', cleanOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Request-Id');
      res.setHeader('Access-Control-Max-Age', '600');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
      return;
    }

    res.setHeader('Vary', 'Origin');
    res.status(403).json({ error: 'Origin not permitted by CORS policy.' });
  };
}
