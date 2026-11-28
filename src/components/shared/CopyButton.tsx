import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CopyButtonProps {
  text: string;
  label: string;
  copiedLabel: string;
  variant?: 'primary' | 'secondary';
}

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
      timerRef.current = setTimeout(() => setCopied(false), 2000);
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
      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap ${baseClass}`}
    >
      {copied ? (
        <>
          <Check aria-hidden="true" className="h-3.5 w-3.5 text-emerald-600" />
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
