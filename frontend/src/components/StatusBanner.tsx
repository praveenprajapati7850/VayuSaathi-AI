import { memo, type ReactNode } from 'react';

interface StatusBannerProps {
  variant: 'warning' | 'error' | 'info';
  urgent?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Readonly<Record<StatusBannerProps['variant'], string>> =
  Object.freeze({
    warning: 'border-amber-200 bg-amber-50/70 text-amber-900',
    error: 'border-rose-200 bg-rose-50/70 text-rose-900',
    info: 'border-slate-200 bg-slate-50 text-slate-700',
  });

/**
 * Accessible status banner rendering `role="alert"` for urgent messages or `<output>` for polite notices.
 *
 * @param props - Banner severity variant, urgency override, and body content.
 * @returns Semantic alert or status output element.
 * @complexity O(1)
 */
export const StatusBanner = memo(function StatusBanner({
  variant,
  urgent = variant === 'error',
  children,
}: StatusBannerProps) {
  const classes = `block rounded-xl border px-5 py-3 text-xs leading-relaxed ${VARIANT_CLASSES[variant]}`;
  if (urgent) {
    return (
      <div role="alert" className={classes}>
        {children}
      </div>
    );
  }
  return <output className={classes}>{children}</output>;
});
