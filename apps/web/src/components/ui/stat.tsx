import type { ReactNode } from 'react';
import { cx } from './cx';

type StatTone = 'neutral' | 'accent' | 'holiday' | 'danger';

const valueTone: Record<StatTone, string> = {
  neutral: 'text-ink',
  accent: 'text-accent',
  holiday: 'text-holiday',
  danger: 'text-danger',
};

/**
 * The row of figures across the top of a view. The gap is the rule: one pixel
 * of the line colour showing between tiles, so the grid divides correctly
 * whether it is two columns or four.
 */
export function StatGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-lg)] border border-line bg-line md:grid-cols-4">
      {children}
    </div>
  );
}

/** A figure with its label. Used only where the number is the point. */
export function Stat({
  label,
  value,
  detail,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  detail?: string;
  tone?: StatTone;
}) {
  return (
    <div className="bg-surface px-4 py-3.5">
      <p className="eyebrow">{label}</p>
      <p className={cx('tabular mt-2 text-xl leading-none font-medium', valueTone[tone])}>
        {value}
      </p>
      {detail ? <p className="mt-1.5 text-xs text-ink-faint">{detail}</p> : null}
    </div>
  );
}
