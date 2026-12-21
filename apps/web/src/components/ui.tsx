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
    'inline-flex items-center justify-center gap-1.5 rounded-[6px] border font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
  const sizes = { sm: 'h-7 px-2.5 text-[13px]', md: 'h-9 px-3.5 text-[14px]' };
  const variants = {
    primary: 'bg-accent border-accent text-white hover:bg-accent-hover hover:border-accent-hover',
    secondary: 'bg-surface border-line-strong text-ink hover:bg-sunken',
    ghost: 'bg-transparent border-transparent text-ink-muted hover:text-ink hover:bg-sunken',
    danger: 'bg-surface border-line-strong text-danger hover:bg-danger-soft',
  };
  return (
    <button className={cx(base, sizes[size], variants[variant], className)} {...rest}>
      {children}
    </button>
  );
}

export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx('rounded-[10px] border border-line bg-surface', className)}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action }: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-3.5">
      <div>
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {description ? <p className="mt-0.5 text-[13px] text-ink-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

/**
 * Badges always carry a word. Colour alone would fail for anyone who cannot
 * distinguish these hues, and a rota is read quickly.
 */
export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'accent' | 'flag' | 'night' | 'danger';
  children: ReactNode;
}) {
  const tones = {
    neutral: 'bg-sunken text-ink-muted border-line',
    accent: 'bg-accent-soft text-accent border-accent-line',
    flag: 'bg-flag-soft text-flag border-flag-line',
    night: 'bg-night-soft text-night border-[#d5dcea]',
    danger: 'bg-danger-soft text-danger border-[#eccbc9]',
  };
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-[4px] border px-1.5 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap',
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

export function ErrorState({ title, detail, onRetry }: {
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
          <div className="h-3 w-24 animate-pulse rounded bg-sunken" />
          <div className="h-3 w-40 animate-pulse rounded bg-sunken" />
          <div className="ml-auto h-3 w-16 animate-pulse rounded bg-sunken" />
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
    flag: 'text-flag',
    danger: 'text-danger',
  };
  return (
    <div className="px-5 py-4">
      <p className="text-[12px] font-semibold uppercase tracking-[0.02em] text-ink-muted">
        {label}
      </p>
      <p className={cx('mt-1.5 text-[26px] font-semibold leading-none tabular', valueTone[tone])}>
        {value}
      </p>
      {detail ? <p className="mt-1.5 text-[12px] text-ink-faint">{detail}</p> : null}
    </div>
  );
}

export { cx };
