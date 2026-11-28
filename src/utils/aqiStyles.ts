import type {
  CpcbCategory,
  DataSourceKind,
  ObservationBasis,
} from '../types/vayu';

export interface CpcbVisualStyle {
  textClass: string;
  barClass: string;
  surfaceClass: string;
  symbol: string;
  rangeLabel: string;
}

/**
 * Accessible, color-blind-safe semantic tokens paired with explicit glyphs and range labels.
 * Never relies on hue alone.
 */
export function getCpcbStyle(category: CpcbCategory): CpcbVisualStyle {
  switch (category) {
    case 'Good':
      return {
        textClass: 'text-emerald-700',
        barClass: 'bg-emerald-600',
        surfaceClass: 'bg-emerald-50/70 border-emerald-200',
        symbol: '●',
        rangeLabel: '0–50',
      };
    case 'Satisfactory':
      return {
        textClass: 'text-teal-700',
        barClass: 'bg-teal-600',
        surfaceClass: 'bg-teal-50/70 border-teal-200',
        symbol: '◐',
        rangeLabel: '51–100',
      };
    case 'Moderate':
      return {
        textClass: 'text-amber-700',
        barClass: 'bg-amber-500',
        surfaceClass: 'bg-amber-50/70 border-amber-200',
        symbol: '▲',
        rangeLabel: '101–200',
      };
    case 'Poor':
      return {
        textClass: 'text-orange-700',
        barClass: 'bg-orange-600',
        surfaceClass: 'bg-orange-50/70 border-orange-200',
        symbol: '▲',
        rangeLabel: '201–300',
      };
    case 'Very Poor':
      return {
        textClass: 'text-rose-700',
        barClass: 'bg-rose-600',
        surfaceClass: 'bg-rose-50/70 border-rose-200',
        symbol: '◆',
        rangeLabel: '301–400',
      };
    case 'Severe':
      return {
        textClass: 'text-red-800',
        barClass: 'bg-red-700',
        surfaceClass: 'bg-red-50/80 border-red-300',
        symbol: '✖',
        rangeLabel: '401–500',
      };
    case 'Insufficient Data':
      return {
        textClass: 'text-slate-600',
        barClass: 'bg-slate-400',
        surfaceClass: 'bg-slate-100 border-slate-200',
        symbol: '○',
        rangeLabel: 'N/A',
      };
  }
}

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

export function isSnapshotStale(
  fetchedAtIso: string | undefined,
  maxAgeMs = 20 * 60 * 1000,
  nowMs = Date.now(),
): boolean {
  if (!fetchedAtIso) return true;
  const parsed = Date.parse(fetchedAtIso);
  if (!Number.isFinite(parsed)) return true;
  return nowMs - parsed > maxAgeMs;
}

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
