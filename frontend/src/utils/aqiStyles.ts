import type { CpcbCategory, DataSourceKind, ObservationBasis } from '@vayu/shared';

/** Tailwind semantic classes, color-blind-safe glyph, and WCAG-verified hex values for a CPCB category. */
export interface CpcbVisualStyle {
  textClass: string;
  barClass: string;
  surfaceClass: string;
  symbol: string;
  rangeLabel: string;
  textHex: string;
  barHex: string;
  surfaceHex: string;
}

/**
 * WCAG 2.2 AA/AAA-verified color palette for all CPCB categories.
 * Every `textHex` achieves >= 4.5:1 (>= 7.0:1 AAA on white) against both `#ffffff` and `surfaceHex`.
 * Every `barHex` achieves >= 3.0:1 (non-text UI component contrast, SC 1.4.11) against `#ffffff`.
 */
export const CPCB_VISUAL_STYLES: Readonly<Record<CpcbCategory, CpcbVisualStyle>> =
  Object.freeze({
    Good: {
      textClass: 'text-emerald-800',
      barClass: 'bg-emerald-700',
      surfaceClass: 'bg-emerald-50 border-emerald-300',
      symbol: '●',
      rangeLabel: '0–50',
      textHex: '#065f46',
      barHex: '#047857',
      surfaceHex: '#ecfdf5',
    },
    Satisfactory: {
      textClass: 'text-teal-800',
      barClass: 'bg-teal-700',
      surfaceClass: 'bg-teal-50 border-teal-300',
      symbol: '◐',
      rangeLabel: '51–100',
      textHex: '#115e59',
      barHex: '#0f766e',
      surfaceHex: '#f0fdfa',
    },
    Moderate: {
      textClass: 'text-amber-800',
      barClass: 'bg-amber-700',
      surfaceClass: 'bg-amber-50 border-amber-300',
      symbol: '▲',
      rangeLabel: '101–200',
      textHex: '#92400e',
      barHex: '#b45309',
      surfaceHex: '#fffbeb',
    },
    Poor: {
      textClass: 'text-orange-800',
      barClass: 'bg-orange-700',
      surfaceClass: 'bg-orange-50 border-orange-300',
      symbol: '▲',
      rangeLabel: '201–300',
      textHex: '#9a3412',
      barHex: '#c2410c',
      surfaceHex: '#fff7ed',
    },
    'Very Poor': {
      textClass: 'text-rose-800',
      barClass: 'bg-rose-700',
      surfaceClass: 'bg-rose-50 border-rose-300',
      symbol: '◆',
      rangeLabel: '301–400',
      textHex: '#9f1239',
      barHex: '#be123c',
      surfaceHex: '#fff1f2',
    },
    Severe: {
      textClass: 'text-red-900',
      barClass: 'bg-red-800',
      surfaceClass: 'bg-red-50 border-red-300',
      symbol: '✖',
      rangeLabel: '401–500',
      textHex: '#7f1d1d',
      barHex: '#991b1b',
      surfaceHex: '#fef2f2',
    },
    'Insufficient Data': {
      textClass: 'text-slate-700',
      barClass: 'bg-slate-600',
      surfaceClass: 'bg-slate-100 border-slate-300',
      symbol: '○',
      rangeLabel: 'N/A',
      textHex: '#334155',
      barHex: '#475569',
      surfaceHex: '#f1f5f9',
    },
  });

const DEFAULT_SNAPSHOT_STALE_MS = 20 * 60 * 1000;

/**
 * Returns accessible, color-blind-safe semantic tokens paired with explicit glyphs and range labels.
 *
 * @param category - CPCB air-quality category.
 * @returns Visual style tokens with verified WCAG contrast ratios.
 * @complexity O(1)
 */
export function getCpcbStyle(category: CpcbCategory): CpcbVisualStyle {
  return CPCB_VISUAL_STYLES[category];
}

/**
 * Formats a data-source provenance key into a concise human-readable label.
 *
 * @param source - Data provenance kind.
 * @returns Plain-language source label.
 * @complexity O(1)
 */
export function formatSourceShortLabel(source: DataSourceKind): string {
  switch (source) {
    case 'openaq-station':
      return 'OpenAQ station snapshot';
    case 'openmeteo-model':
      return 'Modelled estimate (Open-Meteo CAMS)';
    case 'blended-station-model':
      return 'OpenAQ snapshot + Open-Meteo CAMS model';
  }
}

/**
 * Formats a pollutant observation basis and required averaging window into a transparent label.
 *
 * @param basis - Temporal observation basis.
 * @param cpcbRequiredPeriod - CPCB regulatory averaging period (`24h`, `8h`, or `1h`).
 * @returns Plain-language averaging description.
 * @complexity O(1)
 */
export function formatObservationBasisLabel(
  basis: ObservationBasis,
  cpcbRequiredPeriod: '24h' | '8h' | '1h',
): string {
  switch (basis) {
    case '24h-verified-average':
      return '24h verified station avg';
    case '8h-verified-average':
      return '8h verified station avg';
    case '1h-verified-average':
      return '1h verified station avg';
    case 'rolling-model-average':
      return `${cpcbRequiredPeriod} modelled rolling avg`;
    case 'hourly-model-point':
      return '1h modelled point (unaveraged)';
    case 'instantaneous-snapshot':
      return 'Latest sensor snapshot (not 24h avg)';
  }
}

/**
 * Determines whether a snapshot fetch timestamp is older than the staleness threshold (20 minutes).
 *
 * @param fetchedAtIso - ISO-8601 fetch timestamp.
 * @param maxAgeMs - Maximum acceptable age in milliseconds.
 * @param nowMs - Reference current epoch timestamp in milliseconds.
 * @returns True when missing, unparseable, or older than `maxAgeMs`.
 * @complexity O(1)
 */
export function isSnapshotStale(
  fetchedAtIso: string | undefined,
  maxAgeMs = DEFAULT_SNAPSHOT_STALE_MS,
  nowMs = Date.now(),
): boolean {
  if (!fetchedAtIso) return true;
  const parsed = Date.parse(fetchedAtIso);
  if (!Number.isFinite(parsed)) return true;
  return nowMs - parsed > maxAgeMs;
}

/**
 * Formats an ISO-8601 timestamp into an Indian English short date/time string.
 *
 * @param iso - ISO-8601 timestamp string.
 * @returns Human-readable formatted timestamp or fallback label.
 * @complexity O(1)
 */
export function formatReadableTimestamp(iso: string | undefined): string {
  if (!iso) return 'Timestamp unavailable';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}
