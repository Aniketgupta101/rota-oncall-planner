'use client';

import { motion } from 'motion/react';
import { Badge, cx } from '@/components/ui';
import { crossesDay, dateOnly, timeOnly, zoneLabel } from '@/lib/format';

export type Shift = {
  id: string;
  slotId: string;
  startUtc: string;
  endUtc: string;
  memberId: string | null;
  memberName: string | null;
  memberTimezone: string | null;
  memberCountry: string | null;
  isWeekendForAssignee: boolean;
  isHolidayForAssignee: boolean;
  isNightForAssignee: boolean;
  reason: { summary: string };
};

/**
 * One row of the month.
 *
 * On a wide screen the three things a lead compares sit in their own columns:
 * when it is for them, who has it, and what kind of shift it is. Below that
 * the columns stack, because a 390px row with three columns is three columns
 * of nothing.
 */
export function ShiftRow({
  shift,
  viewerZone,
  selected,
  index,
  onSelect,
}: {
  shift: Shift;
  viewerZone: string;
  selected: boolean;
  index: number;
  onSelect: () => void;
}) {
  const iso =
    typeof shift.startUtc === 'string' ? shift.startUtc : new Date(shift.startUtc).toISOString();
  const assigneeZone = shift.memberTimezone;
  const dayShift = assigneeZone ? crossesDay(iso, viewerZone, assigneeZone) : false;

  return (
    <motion.li
      initial={{ opacity: 0, y: 3 }}
      animate={{ opacity: 1, y: 0 }}
      // Staggered just enough that a regenerated month reads as arriving,
      // and capped so the last row of thirty one is not a second late.
      transition={{ delay: Math.min(index, 12) * 0.012 }}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className={cx(
          'flex w-full items-start gap-3 px-4 py-3 text-left sm:items-center sm:gap-4',
          'transition-colors duration-150 ease-out',
          selected ? 'bg-accent-weak' : 'hover:bg-sunken',
        )}
      >
        {/* The reader's own time: the column they scan down. */}
        <div className="w-[88px] shrink-0 sm:w-[104px]">
          <p className="tabular text-sm font-semibold text-ink">{dateOnly(iso, viewerZone)}</p>
          <p className="tabular mt-0.5 text-xs text-ink-faint">
            {timeOnly(iso, viewerZone)} {zoneLabel(iso, viewerZone)}
          </p>
        </div>

        <div className="min-w-0 flex-1">
          {shift.memberId ? (
            <>
              <p className="truncate text-base font-medium text-ink">{shift.memberName}</p>
              {assigneeZone ? (
                <p className="tabular mt-0.5 truncate text-xs text-ink-muted">
                  {timeOnly(iso, assigneeZone)} {zoneLabel(iso, assigneeZone)} their time
                  {dayShift ? `, ${dateOnly(iso, assigneeZone)}` : ''}
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-base font-medium text-danger">Nobody on call</p>
          )}

          {/* Below the name on a phone, in its own column on a wide screen. */}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 sm:hidden">
            <Tags shift={shift} dayShift={dayShift} />
          </div>
        </div>

        <div className="hidden shrink-0 items-center gap-3 sm:flex">
          <Tags shift={shift} dayShift={dayShift} />
        </div>
      </button>
    </motion.li>
  );
}

function Tags({ shift, dayShift }: { shift: Shift; dayShift: boolean }) {
  return (
    <>
      {dayShift ? <Badge>Next day</Badge> : null}
      {shift.isWeekendForAssignee ? <Badge tone="weekend">Weekend</Badge> : null}
      {shift.isNightForAssignee ? <Badge tone="night">Night</Badge> : null}
      {shift.isHolidayForAssignee ? <Badge tone="holiday">Holiday</Badge> : null}
      {!shift.memberId ? <Badge tone="danger">Uncovered</Badge> : null}
    </>
  );
}
