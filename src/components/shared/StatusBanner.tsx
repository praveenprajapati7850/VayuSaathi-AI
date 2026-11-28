import { memo, type ReactNode } from 'react';

interface StatusBannerProps {
  variant: 'warning' | 'error' | 'info';
  urgent?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<StatusBannerProps['variant'], string> = {
  warning: 'border-amber-200 bg-amber-50/70 text-amber-900',
  error: 'border-rose-200 bg-rose-50/70 text-rose-900',
  info: 'border-slate-200 bg-slate-50 text-slate-700',
};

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
