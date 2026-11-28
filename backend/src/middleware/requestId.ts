import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const SAFE_REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{4,64}$/;

/**
 * Generates or validates an incoming `X-Request-Id` correlation header, echoes it on
 * the HTTP response, and stores it on `res.locals.requestId` for structured logging.
 *
 * @param generateId - Optional injectable ID generator for deterministic tests.
 * @returns Express middleware attaching correlation IDs.
 * @complexity Time: O(1), Space: O(1).
 */
export function createRequestIdMiddleware(generateId: () => string = randomUUID) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const incoming = req.headers['x-request-id'];
    const candidate = typeof incoming === 'string' ? incoming.trim() : '';
    const requestId = SAFE_REQUEST_ID_PATTERN.test(candidate) ? candidate : generateId();
    res.locals.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    next();
  };
}
