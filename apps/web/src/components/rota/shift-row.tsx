'use client';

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

export function ShiftRow({
  shift,
  viewerZone,
  selected,
  onSelect,
}: {
  shift: Shift;
  viewerZone: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const iso =
    typeof shift.startUtc === 'string' ? shift.startUtc : new Date(shift.startUtc).toISOString();
  const assigneeZone = shift.memberTimezone;
  const dayShift = assigneeZone ? crossesDay(iso, viewerZone, assigneeZone) : false;

  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className={cx(
          'flex w-full items-center gap-4 px-5 py-3 text-left transition-colors',
          selected ? 'bg-accent-wash' : 'hover:bg-sunken',
        )}
      >
        {/* Viewer's own time: the column they scan down. */}
        <div className="w-[108px] shrink-0">
          <p className="text-[13px] font-medium text-ink tabular">{dateOnly(iso, viewerZone)}</p>
          <p className="text-[12px] text-ink-faint tabular">
            {timeOnly(iso, viewerZone)} {zoneLabel(iso, viewerZone)}
          </p>
        </div>

        <div className="min-w-0 flex-1">
          {shift.memberId ? (
            <>
              <p className="truncate text-[13px] font-medium text-ink">{shift.memberName}</p>
              {assigneeZone ? (
                <p className="truncate text-[12px] text-ink-muted tabular">
                  {timeOnly(iso, assigneeZone)} {zoneLabel(iso, assigneeZone)} their time
                  {dayShift ? ` · ${dateOnly(iso, assigneeZone)}` : ''}
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-[13px] font-medium text-danger">Nobody on call</p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {dayShift ? <Badge tone="neutral">Next day</Badge> : null}
          {shift.isWeekendForAssignee ? <Badge tone="weekend">Weekend</Badge> : null}
          {shift.isNightForAssignee ? <Badge tone="night">Night</Badge> : null}
          {shift.isHolidayForAssignee ? <Badge tone="holiday">Holiday</Badge> : null}
          {!shift.memberId ? <Badge tone="danger">Uncovered</Badge> : null}
        </div>
      </button>
    </li>
  );
}
