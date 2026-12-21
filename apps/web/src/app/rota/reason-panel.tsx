'use client';

import { Badge, Card, CardHeader } from '@/components/ui';
import { dateOnly, timeOnly, zoneLabel } from '@/lib/format';
import type { Shift } from './shift-row';

export type SelectedShift = Shift & {
  reason: {
    summary: string;
    breakdown: Record<string, number> | null;
    considered: {
      memberId: string;
      memberName: string;
      cost: number | null;
      blockedBy: string | null;
    }[];
  };
};

const costLabels: Record<string, string> = {
  shiftsSoFar: 'Shifts already held',
  weekendShifts: 'Weekends already held',
  holidayShifts: 'Holidays already worked',
  nightShifts: 'Nights already held',
  restShortfall: 'Short rest',
};

/**
 * The "why this person" panel. Everything here was computed by the API when
 * the rota was generated; the client only displays it.
 */
export function ReasonPanel({
  shift,
  viewerZone,
}: {
  shift: SelectedShift | null;
  viewerZone: string;
}) {
  if (!shift) {
    return (
      <Card>
        <CardHeader title="Why this person" />
        <p className="px-5 py-8 text-center text-[13px] text-ink-muted">
          Select a shift to see who was considered and why it went to them.
        </p>
      </Card>
    );
  }

  const iso =
    typeof shift.startUtc === 'string' ? shift.startUtc : new Date(shift.startUtc).toISOString();
  const breakdown = shift.reason.breakdown;
  const considered = shift.reason.considered ?? [];
  const available = considered.filter((c) => c.blockedBy === null);
  const blocked = considered.filter((c) => c.blockedBy !== null);

  return (
    <Card>
      <CardHeader
        title="Why this person"
        description={`${dateOnly(iso, viewerZone)}, ${timeOnly(iso, viewerZone)} ${zoneLabel(iso, viewerZone)}`}
      />

      <div className="space-y-4 px-5 py-4">
        <p className="text-[13px] leading-relaxed text-ink">{shift.reason.summary}</p>

        {breakdown ? (
          <div>
            <p className="field-label">Cost that decided it</p>
            <dl className="space-y-1">
              {Object.entries(breakdown)
                .filter(([key]) => key !== 'total')
                .map(([key, value]) => (
                  <div key={key} className="flex justify-between text-[12px]">
                    <dt className="text-ink-muted">{costLabels[key] ?? key}</dt>
                    <dd className="tabular text-ink">{value}</dd>
                  </div>
                ))}
              <div className="flex justify-between border-t border-line pt-1 text-[12px] font-medium">
                <dt className="text-ink">Total</dt>
                <dd className="tabular text-ink">{breakdown.total}</dd>
              </div>
            </dl>
            <p className="mt-1.5 text-[11px] text-ink-faint">
              Lower wins. Ties break on member id.
            </p>
          </div>
        ) : null}

        {available.length > 0 ? (
          <div>
            <p className="field-label">Also available</p>
            <ul className="space-y-1">
              {available
                .filter((c) => c.memberId !== shift.memberId)
                .map((c) => (
                  <li key={c.memberId} className="flex justify-between text-[12px]">
                    <span className="text-ink-muted">{c.memberName}</span>
                    <span className="tabular text-ink-faint">{c.cost}</span>
                  </li>
                ))}
            </ul>
          </div>
        ) : null}

        {blocked.length > 0 ? (
          <div>
            <p className="field-label">Ruled out</p>
            <ul className="space-y-1.5">
              {blocked.map((c) => (
                <li key={c.memberId} className="text-[12px]">
                  <span className="text-ink-muted">{c.memberName}</span>{' '}
                  <span className="text-ink-faint">— {c.blockedBy}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {shift.isHolidayForAssignee ? (
          <p className="rounded-[6px] border border-flag-line bg-flag-soft px-3 py-2 text-[12px] text-flag">
            <Badge tone="flag">Review</Badge>{' '}
            <span className="ml-1">
              This person is on a public holiday. Nobody else could cover the slot.
            </span>
          </p>
        ) : null}
      </div>
    </Card>
  );
}
