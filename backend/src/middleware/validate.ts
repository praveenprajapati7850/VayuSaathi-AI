import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';
import { badRequestError } from '../utils/httpError';

/**
 * Formats Zod validation issues into safe, field-qualified messages.
 *
 * @param error - Zod validation failure object.
 * @returns Array of formatted field error strings.
 */
export function formatZodIssues(error: z.ZodError): string[] {
  return error.issues.map(
    (issue) => `${issue.path.join('.') || 'input'}: ${issue.message}`,
  );
}

/**
 * Express middleware validating `req.query` against a shared Zod schema and storing the
 * typed result in `res.locals.validatedQuery`.
 *
 * @param schema - Zod schema validating the query string object.
 * @param errorMessage - Client-safe validation error headline.
 * @returns Express request handler forwarding `HttpError(400)` on failure.
 */
export function validateQuery<T>(schema: z.ZodType<T>, errorMessage: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      next(badRequestError(errorMessage, formatZodIssues(parsed.error)));
      return;
    }
    res.locals.validatedQuery = parsed.data;
    next();
  };
}

/**
 * Express middleware validating `req.body` against a shared Zod schema and storing the
 * typed result in `res.locals.validatedBody`.
 *
 * @param schema - Zod schema validating the JSON body.
 * @param errorMessage - Client-safe validation error headline.
 * @returns Express request handler forwarding `HttpError(400)` on failure.
 */
export function validateBody<T>(schema: z.ZodType<T>, errorMessage: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(badRequestError(errorMessage, formatZodIssues(parsed.error)));
      return;
    }
    res.locals.validatedBody = parsed.data;
    next();
  };
}
