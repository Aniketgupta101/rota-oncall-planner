'use client';

import { motion } from 'motion/react';
import { Badge } from '@/components/ui';

export type LoadRow = {
  memberId: string;
  memberName: string;
  shifts: number;
  weekend: number;
  night: number;
  holiday: number;
};

/**
 * Who is carrying what. A bar beats a column of figures here: the question a
 * lead actually asks is "is anyone carrying too much", which is a comparison,
 * and a comparison is faster to see than to read. The figure stays on the row
 * for anyone who needs the exact number.
 *
 * The bar sits between the name and the count on a wide screen and drops to
 * its own line on a phone, which is the only part of the row that can afford
 * to be narrow.
 */
export function LoadList({ rows }: { rows: LoadRow[] }) {
  const busiest = rows.reduce((max, row) => Math.max(max, row.shifts), 1);

  return (
    <ul className="divide-y divide-line">
      {rows.map((row, index) => {
        const marks = [
          { key: 'weekend', tone: 'weekend', count: row.weekend, word: 'weekend' },
          { key: 'night', tone: 'night', count: row.night, word: 'night' },
          { key: 'holiday', tone: 'holiday', count: row.holiday, word: 'holiday' },
        ] as const;
        const shown = marks.filter((mark) => mark.count > 0);

        return (
          <li
            key={row.memberId}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2.5 px-4 py-3.5 sm:grid-cols-[minmax(110px,190px)_minmax(0,1fr)_auto]"
          >
            <span className="truncate text-sm font-medium text-ink">{row.memberName}</span>

            <span className="tabular order-2 justify-self-end text-sm whitespace-nowrap text-ink sm:order-3">
              {row.shifts}
              <span className="ml-1 text-xs font-normal text-ink-faint">
                {row.shifts === 1 ? 'shift' : 'shifts'}
              </span>
            </span>

            <div className="order-3 col-span-2 h-[3px] w-full bg-sunken sm:order-2 sm:col-span-1">
              <motion.span
                className="block h-full origin-left bg-accent"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: row.shifts / busiest }}
                transition={{ delay: Math.min(index, 10) * 0.03, duration: 0.45 }}
              />
            </div>

            {shown.length > 0 ? (
              <div className="order-4 col-span-2 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 sm:col-span-1">
                {shown.map((mark) => (
                  <Badge key={mark.key} tone={mark.tone}>
                    {mark.count} {mark.word}
                  </Badge>
                ))}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
