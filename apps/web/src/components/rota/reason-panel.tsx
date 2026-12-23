'use client';

import { Badge, Button, Card, CardHeader } from '@/components/ui';
import { dateOnly, timeOnly, zoneLabel } from '@/lib/format';
import type { Shift } from '@/components/rota/shift-row';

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
  onClose,
}: {
  shift: SelectedShift | null;
  viewerZone: string;
  /** Given only where the panel appears inline, which is the phone layout. */
  onClose?: () => void;
}) {
  if (!shift) {
    return (
      <Card>
        <CardHeader title="Why this person" />
        <p className="px-4 py-10 text-center text-sm text-ink-muted">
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
        action={
          onClose ? (
            <Button size="sm" variant="ghost" onClick={onClose} aria-label="Close">
              Close
            </Button>
          ) : undefined
        }
      />

      <div className="space-y-4 px-4 py-4">
        <p className="text-sm leading-relaxed text-ink">{shift.reason.summary}</p>

        {breakdown ? (
          <div>
            <p className="eyebrow mb-1.5">Cost that decided it</p>
            <dl className="space-y-1">
              {Object.entries(breakdown)
                .filter(([key]) => key !== 'total')
                .map(([key, value]) => (
                  <div key={key} className="flex justify-between text-xs">
                    <dt className="text-ink-muted">{costLabels[key] ?? key}</dt>
                    <dd className="tabular text-ink">{value}</dd>
                  </div>
                ))}
              <div className="flex justify-between border-t border-line pt-1 text-xs font-medium">
                <dt className="text-ink">Total</dt>
                <dd className="tabular text-ink">{breakdown.total}</dd>
              </div>
            </dl>
            <p className="mt-1.5 text-micro text-ink-faint">Lower wins. Ties break on member id.</p>
          </div>
        ) : null}

        {available.length > 0 ? (
          <div>
            <p className="eyebrow mb-1.5">Also available</p>
            <ul className="space-y-1">
              {available
                .filter((c) => c.memberId !== shift.memberId)
                .map((c) => (
                  <li key={c.memberId} className="flex justify-between text-xs">
                    <span className="text-ink-muted">{c.memberName}</span>
                    <span className="tabular text-ink-faint">{c.cost}</span>
                  </li>
                ))}
            </ul>
          </div>
        ) : null}

        {blocked.length > 0 ? (
          <div>
            <p className="eyebrow mb-1.5">Ruled out</p>
            <ul className="space-y-1.5">
              {blocked.map((c) => (
                <li key={c.memberId} className="text-xs">
                  <span className="text-ink-muted">{c.memberName}</span>{' '}
                  <span className="text-ink-faint">{c.blockedBy}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {shift.isHolidayForAssignee ? (
          <div className="rounded-[var(--radius-sm)] border-l-2 border-holiday bg-sunken px-3 py-2.5">
            <Badge tone="holiday">Review</Badge>
            <p className="mt-1.5 text-xs leading-relaxed text-holiday">
              This person is on a public holiday. Nobody else could cover the slot.
            </p>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
