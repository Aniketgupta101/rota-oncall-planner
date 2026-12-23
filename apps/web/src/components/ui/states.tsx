import type { ReactNode } from 'react';
import { formatApiError } from '@/lib/format';
import { Button } from './button';
import { cx } from './cx';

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
    <div className="px-5 py-9 text-center sm:py-12">
      <p className="text-base font-semibold text-ink">{title}</p>
      <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-ink-muted">
        {description}
      </p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

/** Says what went wrong and offers the one thing worth trying. */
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
    <div className="px-5 py-8 text-center sm:py-10">
      <p className="text-base font-semibold text-danger">{title}</p>
      {detail ? <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-muted">{detail}</p> : null}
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

/** An inline failure beside the control that caused it. */
export function InlineError({ message, className }: { message: string; className?: string }) {
  return (
    <p
      role="alert"
      className={cx(
        'border-l-2 border-danger bg-surface py-1.5 pl-2.5 text-sm text-danger',
        className,
      )}
    >
      {formatApiError(message)}
    </p>
  );
}

/** Skeletons match the shape of what is loading, so the layout does not jump. */
export function SkeletonRows({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <div className={cx('divide-y divide-line', className)} aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3.5">
          <div className="h-2.5 w-20 animate-pulse rounded-[var(--radius-sm)] bg-sunken" />
          <div className="h-2.5 w-32 animate-pulse rounded-[var(--radius-sm)] bg-sunken sm:w-44" />
          <div className="ml-auto h-2.5 w-12 animate-pulse rounded-[var(--radius-sm)] bg-sunken" />
        </div>
      ))}
    </div>
  );
}
