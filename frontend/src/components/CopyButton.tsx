import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CopyButtonProps {
  text: string;
  label: string;
  copiedLabel: string;
  variant?: 'primary' | 'secondary';
}

const RESET_COPIED_DELAY_MS = 2_000;

/**
 * Accessible clipboard copy button with polite live confirmation state.
 *
 * @param props - Text to copy, idle/copied labels, and visual variant.
 * @returns Button element with >= 44px touch target height.
 * @complexity O(n) where n is length of copied text
 */
export const CopyButton = memo(function CopyButton({
  text,
  label,
  copiedLabel,
  variant = 'secondary',
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), RESET_COPIED_DELAY_MS);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  }, [text]);

  const baseClass =
    variant === 'primary'
      ? 'bg-teal-700 text-white hover:bg-teal-800'
      : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50';

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-live="polite"
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${baseClass}`}
    >
      {copied ? (
        <>
          <Check
            aria-hidden="true"
            className={`h-3.5 w-3.5 ${variant === 'primary' ? 'text-white' : 'text-emerald-800'}`}
          />
          {copiedLabel}
        </>
      ) : (
        <>
          <Copy aria-hidden="true" className="h-3.5 w-3.5" />
          {label}
        </>
      )}
    </button>
  );
});
