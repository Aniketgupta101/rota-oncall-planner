'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { monthLabel } from '@/lib/format';

/** The selected month lives in the URL, so a view can be linked and shared. */
export function useSelectedMonth() {
  const params = useSearchParams();
  const now = new Date();
  const year = Number(params.get('year')) || now.getUTCFullYear();
  const month = Number(params.get('month')) || now.getUTCMonth() + 1;
  return { year, month };
}

/**
 * One bordered control rather than three loose pieces: the arrows belong to
 * the month they move, and on a phone the label takes whatever width is left
 * instead of forcing the row to wrap.
 */
export function MonthPicker({ year, month }: { year: number; month: number }) {
  const router = useRouter();

  const go = (by: number) => {
    const date = new Date(Date.UTC(year, month - 1 + by, 1));
    router.push(`?year=${date.getUTCFullYear()}&month=${date.getUTCMonth() + 1}`);
  };

  const step =
    'grid h-9 w-9 shrink-0 place-items-center text-ink-muted transition-colors duration-150 ease-out hover:bg-sunken hover:text-ink';

  return (
    <div className="flex h-9 min-w-0 flex-1 items-center rounded-[var(--radius)] border border-line-strong bg-surface sm:flex-none">
      <button type="button" className={step} aria-label="Previous month" onClick={() => go(-1)}>
        <Chevron direction="left" />
      </button>
      <span className="min-w-0 flex-1 truncate border-x border-line px-2 text-center text-sm font-medium text-ink sm:w-[124px] sm:flex-none">
        {monthLabel(year, month)}
      </span>
      <button type="button" className={step} aria-label="Next month" onClick={() => go(1)}>
        <Chevron direction="right" />
      </button>
    </div>
  );
}

function Chevron({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={direction === 'left' ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5'} />
    </svg>
  );
}
