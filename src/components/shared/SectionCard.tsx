import { memo, type ReactNode } from 'react';

interface SectionCardProps {
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
}

export const SectionCard = memo(function SectionCard({
  children,
  className = '',
  ariaLabel,
}: SectionCardProps) {
  return (
    <section
      aria-label={ariaLabel}
      className={`rounded-xl border border-slate-200 bg-white p-6 ${className}`.trim()}
    >
      {children}
    </section>
  );
});
