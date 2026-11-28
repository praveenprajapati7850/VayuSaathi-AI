import type { NextFunction, Request, Response } from 'express';

/**
 * Safe terminal Express 5 error middleware.
 * Handles malformed JSON syntax errors (400) and unexpected exceptions (500)
 * without leaking stack traces, internal hostnames, or upstream provider payloads.
 */
export function safeErrorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'Malformed JSON request body.' });
    return;
  }

  if (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    (err as { type?: string }).type === 'entity.too.large'
  ) {
    res.status(413).json({ error: 'Request payload exceeds maximum allowed size.' });
    return;
  }

  if (res.headersSent) {
    return;
  }

  res.status(500).json({
    error: 'An unexpected server error occurred. Please retry shortly.',
  });
}
