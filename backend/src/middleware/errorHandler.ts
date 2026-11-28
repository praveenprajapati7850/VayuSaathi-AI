import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../utils/httpError';
import type { StructuredLogger } from '../utils/logger';

function isEntityTooLargeError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    (err as { type?: unknown }).type === 'entity.too.large'
  );
}

/**
 * Creates the single terminal Express error middleware that maps {@link HttpError},
 * malformed JSON syntax errors (400), oversized bodies (413), and unexpected exceptions (500)
 * into safe JSON responses without ever leaking stack traces or internal upstream payloads.
 *
 * @param logger - Structured logger recording server-side error events with `requestId`.
 * @returns Express 4-argument error-handling middleware.
 */
export function createErrorHandler(logger: StructuredLogger) {
  return (err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
    const requestId =
      typeof res.locals.requestId === 'string' ? res.locals.requestId : undefined;

    if (res.headersSent) {
      return;
    }

    if (err instanceof HttpError) {
      if (err.statusCode >= 500) {
        logger.warn('Handled gateway/server HttpError', {
          requestId,
          statusCode: err.statusCode,
          code: err.code,
        });
      }
      res.status(err.statusCode).json({
        error: err.message,
        ...(err.issues !== undefined ? { issues: err.issues } : {}),
        ...(err.extraPayload ?? {}),
      });
      return;
    }

    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }

    if (isEntityTooLargeError(err)) {
      res.status(413).json({ error: 'Request payload exceeds maximum allowed size.' });
      return;
    }

    logger.error('Unhandled server exception', {
      requestId,
      errorName: err instanceof Error ? err.name : 'UnknownError',
    });

    res.status(500).json({
      error: 'An unexpected server error occurred. Please retry shortly.',
    });
  };
}
