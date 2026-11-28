import { memo } from 'react';

interface ComparisonBarPairProps {
  title: string;
  summaryText: string;
  baselineLabel: string;
  baselinePct: number;
  targetLabel: string;
  targetPct: number;
  targetFillHex: string;
}

/**
 * Accessible decorative SVG horizontal comparison bar pair avoiding inline CSS styles.
 *
 * @param props - Metric title, numeric summary, baseline/target labels, percentages, and accent hex.
 * @returns Two-row comparative bar visual block.
 * @complexity O(1)
 */
export const ComparisonBarPair = memo(function ComparisonBarPair({
  title,
  summaryText,
  baselineLabel,
  baselinePct,
  targetLabel,
  targetPct,
  targetFillHex,
}: ComparisonBarPairProps) {
  const safeBase = Math.min(100, Math.max(2, Math.round(baselinePct)));
  const safeTarget = Math.min(100, Math.max(2, Math.round(targetPct)));

  return (
    <div>
      <div className="flex justify-between text-xs text-slate-700">
        <span>{title}</span>
        <span className="font-mono tabular-nums">{summaryText}</span>
      </div>
      <div className="mt-2 space-y-2">
        <div className="flex items-center gap-3">
          <span className="w-32 truncate text-xs text-slate-600">{baselineLabel}</span>
          <svg
            aria-hidden="true"
            viewBox="0 0 100 10"
            preserveAspectRatio="none"
            className="h-2.5 flex-1 rounded"
          >
            <rect x={0} y={0} width={100} height={10} rx={3} fill="#e2e8f0" />
            <rect x={0} y={0} width={safeBase} height={10} rx={3} fill="#475569" />
          </svg>
        </div>
        <div className="flex items-center gap-3">
          <span className="w-32 truncate text-xs font-medium text-slate-900">
            {targetLabel}
          </span>
          <svg
            aria-hidden="true"
            viewBox="0 0 100 10"
            preserveAspectRatio="none"
            className="h-2.5 flex-1 rounded"
          >
            <rect x={0} y={0} width={100} height={10} rx={3} fill="#e2e8f0" />
            <rect
              x={0}
              y={0}
              width={safeTarget}
              height={10}
              rx={3}
              fill={targetFillHex}
            />
          </svg>
        </div>
      </div>
    </div>
  );
});
