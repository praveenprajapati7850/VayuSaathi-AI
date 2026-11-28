import type { NextFunction, Request, Response } from 'express';

/**
 * Normalizes and validates an exact HTTP/HTTPS origin string (scheme + host + optional port).
 * Rejects wildcards, non-HTTP(S) schemes, credentials, and malformed URLs.
 */
export function normalizeExactOrigin(rawOrigin: string): string | null {
  const trimmed = rawOrigin.trim();
  if (!trimmed || trimmed.includes('*')) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }
    // Reject inputs that attempt to include paths, query strings, or fragments beyond root "/"
    if (
      (parsed.pathname && parsed.pathname !== '/') ||
      parsed.search ||
      parsed.hash
    ) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Parses comma-separated ALLOWED_ORIGINS plus explicit origin entries into a deduplicated,
 * validated list of exact origins. Invalid or wildcard entries are discarded.
 */
export function parseAllowedOrigins(rawInputs: Array<string | undefined>): string[] {
  const result = new Set<string>();
  for (const raw of rawInputs) {
    if (!raw) continue;
    for (const candidate of raw.split(',')) {
      const normalized = normalizeExactOrigin(candidate);
      if (normalized) {
        result.add(normalized);
      }
    }
  }
  return [...result];
}

/**
 * Strict CORS allowlist middleware.
 * - Validates Origin headers as exact HTTP/HTTPS origins.
 * - Permits requests matching explicitly configured origins or the authoritative request Host header.
 * - Never trusts client-spoofable X-Forwarded-Host headers to bypass origin validation.
 * - Correctly handles OPTIONS preflight requests (204 for allowed, 403 for unauthorized).
 */
export function createCorsMiddleware(allowedOrigins: string[]) {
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
    if (!cleanOrigin) {
      res.status(403).json({
        error: 'Malformed or unsupported Origin header.',
      });
      return;
    }

    // Use only the authoritative Host header for same-origin checks — never X-Forwarded-Host
    const hostHeader =
      typeof req.headers.host === 'string' ? req.headers.host.trim() : '';
    const isSameOrigin =
      hostHeader.length > 0 &&
      !hostHeader.includes(',') &&
      !/\s/.test(hostHeader) &&
      (cleanOrigin === `https://${hostHeader}` ||
        cleanOrigin === `http://${hostHeader}`);

    if (isSameOrigin || normalizedSet.has(cleanOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', cleanOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Access-Control-Max-Age', '600');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
      return;
    }

    res.setHeader('Vary', 'Origin');
    res.status(403).json({
      error: 'Origin not permitted by CORS policy.',
    });
  };
}
