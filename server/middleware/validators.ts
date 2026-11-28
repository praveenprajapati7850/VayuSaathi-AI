import { z } from 'zod';
import { HouseholdProfileSchema } from '../../src/types/vayu';

export const LocationSearchQuerySchema = z
  .object({
    q: z.string().trim().max(80).optional().default(''),
  })
  .strict();

export const CoordinateQuerySchema = z
  .object({
    lat: z.coerce.number().finite().min(-90).max(90),
    lon: z.coerce.number().finite().min(-180).max(180),
    name: z.string().trim().min(1).max(100).optional(),
    region: z.string().trim().max(100).optional(),
    country: z.string().trim().max(80).optional(),
    refresh: z.enum(['0', '1', 'true', 'false']).optional(),
  })
  .strict();

export const RoutineRequestBodySchema = z
  .object({
    location: z
      .object({
        id: z.string().trim().min(1).max(80),
        name: z.string().trim().min(1).max(100),
        region: z.string().trim().max(100),
        country: z.string().trim().max(80),
        lat: z.number().finite().min(-90).max(90),
        lon: z.number().finite().min(-180).max(180),
        timezone: z.string().trim().max(64).optional(),
      })
      .strict(),
    profile: HouseholdProfileSchema,
  })
  .strict();

/**
 * Strips control characters, bidi overrides, and prompt-injection delimiters from
 * user-supplied free text before interpolation into prompts or logs.
 */
export function sanitizeFreeText(
  input: string | undefined,
  maxLength = 200,
): string {
  if (!input) return '';
  let withoutControl = '';
  for (const ch of input) {
    const code = ch.charCodeAt(0);
    // Strip ASCII control chars, DEL, and Unicode bidi override chars (U+202A..U+202E, U+2066..U+2069)
    const isControl =
      code <= 0x1f ||
      code === 0x7f ||
      (code >= 0x202a && code <= 0x202e) ||
      (code >= 0x2066 && code <= 0x2069);
    withoutControl += isControl ? ' ' : ch;
  }
  return withoutControl
    .replace(/[`<>{}[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}
