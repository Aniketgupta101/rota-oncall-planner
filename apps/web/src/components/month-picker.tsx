'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { monthLabel } from '@/lib/format';
import { Button } from './ui';

export function useSelectedMonth() {
  const params = useSearchParams();
  const now = new Date();
  const year = Number(params.get('year')) || now.getUTCFullYear();
  const month = Number(params.get('month')) || now.getUTCMonth() + 1;
  return { year, month };
}

export function MonthPicker({ year, month }: { year: number; month: number }) {
  const router = useRouter();

  function go(delta: number) {
    const date = new Date(Date.UTC(year, month - 1 + delta, 1));
    const params = new URLSearchParams(window.location.search);
    params.set('year', String(date.getUTCFullYear()));
    params.set('month', String(date.getUTCMonth() + 1));
    router.push(`${window.location.pathname}?${params.toString()}`);
  }

  return (
    <div className="flex items-center gap-1">
      <Button size="sm" variant="ghost" onClick={() => go(-1)} aria-label="Previous month">
        ‹
      </Button>
      <span className="min-w-[132px] text-center text-[13px] font-medium text-ink">
        {monthLabel(year, month)}
      </span>
      <Button size="sm" variant="ghost" onClick={() => go(1)} aria-label="Next month">
        ›
      </Button>
    </div>
  );
}
