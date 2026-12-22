import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';

function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
};

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  children,
  ...rest
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-1.5 rounded-[2px] border font-medium transition-colors disabled:opacity-45 disabled:cursor-not-allowed';
  const sizes = { sm: 'h-[26px] px-2.5 text-[12.5px]', md: 'h-[34px] px-3 text-[13.5px]' };
  const variants = {
    primary: 'bg-accent border-accent text-white hover:bg-accent-hover hover:border-accent-hover',
    secondary: 'bg-surface border-line-strong text-ink hover:border-ink-faint',
    ghost: 'bg-transparent border-transparent text-ink-muted hover:text-ink',
    danger: 'bg-surface border-line-strong text-danger hover:border-danger',
  };
  return (
    <button className={cx(base, sizes[size], variants[variant], className)} {...rest}>
      {children}
    </button>
  );
}

export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx('rounded-[3px] border border-line bg-surface', className)} {...rest}>
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line px-4 py-3">
      <div>
        <h2 className="text-[14px] font-semibold text-ink">{title}</h2>
        {description ? <p className="mt-0.5 text-[12.5px] text-ink-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

/**
 * A tag always carries a word. Colour alone would fail anyone who cannot
 * separate these hues, and a rota gets read in a hurry.
 *
 * Deliberately not a filled pill. Thirty one rows each carrying two or three
 * tinted pills turns the table into confetti and buries the one row that
 * matters. A short rule in the state's colour, then the word, reads as
 * annotation on a document instead.
 */
export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'accent' | 'weekend' | 'night' | 'holiday' | 'danger';
  children: ReactNode;
}) {
  const tones = {
    neutral: 'text-ink-faint before:bg-line-strong',
    accent: 'text-accent before:bg-accent',
    weekend: 'text-weekend before:bg-weekend',
    night: 'text-night before:bg-night',
    holiday: 'text-holiday before:bg-holiday',
    danger: 'text-danger before:bg-danger',
  };
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 text-[11px] font-medium tracking-[0.02em] whitespace-nowrap uppercase',
        "before:block before:h-[9px] before:w-[2px] before:content-['']",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="px-5 py-12 text-center">
      <p className="text-[14px] font-medium text-ink">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-[13px] text-ink-muted">{description}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title,
  detail,
  onRetry,
}: {
  title: string;
  detail?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="px-5 py-10 text-center">
      <p className="text-[14px] font-medium text-danger">{title}</p>
      {detail ? <p className="mx-auto mt-1 max-w-md text-[13px] text-ink-muted">{detail}</p> : null}
      {onRetry ? (
        <div className="mt-4 flex justify-center">
          <Button size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** Skeletons match the shape of what is loading, so the layout does not jump. */
export function SkeletonRows({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <div className={cx('divide-y divide-line', className)} aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-3">
          <div className="h-2.5 w-24 animate-pulse rounded-[1px] bg-sunken" />
          <div className="h-2.5 w-40 animate-pulse rounded-[1px] bg-sunken" />
          <div className="ml-auto h-2.5 w-16 animate-pulse rounded-[1px] bg-sunken" />
        </div>
      ))}
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      {children}
      {error ? (
        <span className="mt-1 block text-[12px] text-danger">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-[12px] text-ink-faint">{hint}</span>
      ) : null}
    </label>
  );
}

/** A number with its label, used in the dashboard summary row. */
export function Stat({
  label,
  value,
  detail,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  detail?: string;
  tone?: 'neutral' | 'accent' | 'flag' | 'danger';
}) {
  const valueTone = {
    neutral: 'text-ink',
    accent: 'text-accent',
    flag: 'text-holiday',
    danger: 'text-danger',
  };
  return (
    <div className="px-4 py-3.5">
      <p className="col-head">{label}</p>
      <p className={cx('mt-2 text-[22px] leading-none font-medium tabular', valueTone[tone])}>
        {value}
      </p>
      {detail ? <p className="mt-1.5 text-[12px] text-ink-faint">{detail}</p> : null}
    </div>
  );
}

export { cx };
