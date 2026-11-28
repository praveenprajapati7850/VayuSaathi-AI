/** Canonical application HTTP error codes returned across API endpoints. */
export type HttpErrorCode =
  | 'VALIDATION_ERROR'
  | 'MALFORMED_JSON'
  | 'PAYLOAD_TOO_LARGE'
  | 'ORIGIN_FORBIDDEN'
  | 'RATE_LIMITED'
  | 'UPSTREAM_UNAVAILABLE'
  | 'INTERNAL_ERROR';

/** Optional structured details attached safely to an {@link HttpError} JSON response. */
export interface HttpErrorOptions {
  readonly code: HttpErrorCode;
  readonly issues?: readonly string[];
  readonly extraPayload?: Readonly<Record<string, unknown>>;
  readonly cause?: unknown;
}

/**
 * Typed HTTP error carrying a safe client-facing message, status code, and machine-readable
 * error code. Never exposes stack traces or internal upstream details to HTTP clients.
 */
export class HttpError extends Error {
  readonly statusCode: number;
  readonly code: HttpErrorCode;
  readonly issues: readonly string[] | undefined;
  readonly extraPayload: Readonly<Record<string, unknown>> | undefined;

  /**
   * Constructs a safe HTTP error for centralized handling by `errorHandler`.
   *
   * @param statusCode - HTTP status code (e.g., 400, 403, 413, 429, 502, 500).
   * @param message - Plain-language client-safe error message.
   * @param options - Machine-readable code, optional validation issues, and extra safe fields.
   */
  constructor(statusCode: number, message: string, options: HttpErrorOptions) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.code = options.code;
    this.issues = options.issues;
    this.extraPayload = options.extraPayload;
  }
}

/**
 * Factory for 400 validation errors with field-level Zod issue summaries.
 *
 * @param message - Client-safe summary message.
 * @param issues - Formatted Zod issue descriptions.
 * @returns 400 {@link HttpError}.
 */
export function badRequestError(message: string, issues?: readonly string[]): HttpError {
  return new HttpError(400, message, {
    code: 'VALIDATION_ERROR',
    ...(issues !== undefined ? { issues } : {}),
  });
}

/**
 * Factory for 502 upstream gateway errors when external providers fail.
 *
 * @param message - Client-safe fallback message.
 * @param extraPayload - Optional safe fallback payload (e.g., preset cities).
 * @returns 502 {@link HttpError}.
 */
export function upstreamUnavailableError(
  message: string,
  extraPayload?: Readonly<Record<string, unknown>>,
): HttpError {
  return new HttpError(502, message, {
    code: 'UPSTREAM_UNAVAILABLE',
    ...(extraPayload !== undefined ? { extraPayload } : {}),
  });
}
