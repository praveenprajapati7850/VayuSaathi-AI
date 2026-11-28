import { memo, type ReactNode } from 'react';

interface SectionCardProps {
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
}

/**
 * Reusable bordered surface container for dashboard and calculator sections.
 *
 * @param props - Card children, optional extra classes, and optional accessible landmark label.
 * @returns Styled `<section>` wrapper.
 * @complexity O(1)
 */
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
