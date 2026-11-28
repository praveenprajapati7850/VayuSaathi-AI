import { systemClock, type Clock } from './clock';

/** Supported structured log severities ordered from lowest to highest priority. */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LOG_LEVEL_WEIGHT: Readonly<Record<LogLevel, number>> = Object.freeze({
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
});

const SENSITIVE_KEY_PATTERN =
  /api[-_]?key|secret|token|authorization|password|cookie|email|phone/i;

/**
 * Redacts sensitive keys and credential-shaped strings from structured log metadata.
 *
 * @param meta - Optional metadata dictionary attached to a log event.
 * @returns Sanitized shallow copy safe for JSON log emission.
 * @complexity Time: O(k) where k is the number of metadata keys, Space: O(k).
 */
export function sanitizeLogMeta(
  meta?: Readonly<Record<string, unknown>>,
): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      cleaned[key] = '[REDACTED]';
      continue;
    }
    if (typeof value === 'string') {
      cleaned[key] = value
        .replace(/AIza[0-9A-Za-z_-]{15,}/g, '[REDACTED_KEY]')
        .replace(/sk-[0-9A-Za-z]{15,}/g, '[REDACTED_KEY]')
        .slice(0, 240);
    } else if (
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      value === null
    ) {
      cleaned[key] = value;
    } else if (value instanceof Error) {
      cleaned[key] = value.name;
    }
  }
  return cleaned;
}

/** Structured JSON logger contract supporting optional correlation `requestId` bindings. */
export interface StructuredLogger {
  debug(message: string, meta?: Readonly<Record<string, unknown>>): void;
  info(message: string, meta?: Readonly<Record<string, unknown>>): void;
  warn(message: string, meta?: Readonly<Record<string, unknown>>): void;
  error(message: string, meta?: Readonly<Record<string, unknown>>): void;
  child(bindings: Readonly<Record<string, unknown>>): StructuredLogger;
}

/** Configuration options for {@link createLogger}. */
export interface LoggerOptions {
  readonly minLevel?: LogLevel;
  readonly clock?: Clock;
  readonly writeStdout?: (line: string) => void;
  readonly writeStderr?: (line: string) => void;
  readonly baseBindings?: Readonly<Record<string, unknown>>;
}

function defaultStdoutWriter(line: string): void {
  process.stdout.write(`${line}\n`);
}

function defaultStderrWriter(line: string): void {
  process.stderr.write(`${line}\n`);
}

/**
 * Creates a structured JSON logger with level filtering, injectable clock/writers,
 * secret/PII redaction, and request-id child bindings. Uses `process.stdout`/`stderr`
 * directly so `no-console: error` holds across 100% of production files.
 *
 * @param options - Minimum level, clock, writers, and default field bindings.
 * @returns {@link StructuredLogger} instance.
 * @complexity Time: O(k) per log emission, Space: O(k).
 */
export function createLogger(options: LoggerOptions = {}): StructuredLogger {
  const minLevel = options.minLevel ?? 'info';
  const minWeight = LOG_LEVEL_WEIGHT[minLevel];
  const clock = options.clock ?? systemClock;
  const writeStdout = options.writeStdout ?? defaultStdoutWriter;
  const writeStderr = options.writeStderr ?? defaultStderrWriter;
  const baseBindings = sanitizeLogMeta(options.baseBindings);

  const emit = (
    level: LogLevel,
    message: string,
    meta?: Readonly<Record<string, unknown>>,
  ): void => {
    if (LOG_LEVEL_WEIGHT[level] < minWeight) return;

    const entry: Record<string, unknown> = {
      timestamp: clock.nowIso(),
      level,
      service: 'vayusaathi-ai',
      message,
    };

    const mergedMeta = {
      ...baseBindings,
      ...sanitizeLogMeta(meta),
    };
    if (Object.keys(mergedMeta).length > 0) {
      entry.meta = mergedMeta;
    }

    const serialized = JSON.stringify(entry);
    if (level === 'error' || level === 'warn') {
      writeStderr(serialized);
    } else {
      writeStdout(serialized);
    }
  };

  return {
    debug: (message, meta) => emit('debug', message, meta),
    info: (message, meta) => emit('info', message, meta),
    warn: (message, meta) => emit('warn', message, meta),
    error: (message, meta) => emit('error', message, meta),
    child: (bindings) =>
      createLogger({
        minLevel,
        clock,
        writeStdout,
        writeStderr,
        baseBindings: { ...baseBindings, ...bindings },
      }),
  };
}
