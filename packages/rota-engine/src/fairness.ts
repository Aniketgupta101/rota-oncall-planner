import type { Assignment, FairnessReport, Member, MemberLoad, Slot } from './types.ts';
import { slotHours } from './slots.ts';
import { isNightFor, isWeekendFor } from './time.ts';

/** Relative importance of each spread when reducing fairness to one number. */
const spreadWeights = { shifts: 1, weekend: 1.5, night: 1.5 } as const;

export function buildFairnessReport(
  members: readonly Member[],
  slots: readonly Slot[],
  assignments: readonly Assignment[],
): FairnessReport {
  const hoursBySlot = new Map(slots.map((s) => [s.id, slotHours(s)] as const));
  const loads = new Map<string, MemberLoad>(
    members
      .filter((m) => m.active)
      .map((m) => [
        m.id,
        {
          memberId: m.id,
          memberName: m.name,
          shifts: 0,
          weekendShifts: 0,
          holidayShifts: 0,
          nightShifts: 0,
          hours: 0,
        },
      ]),
  );

  let openSlots = 0;
  for (const a of assignments) {
    if (a.memberId === null) {
      openSlots += 1;
      continue;
    }
    const load = loads.get(a.memberId);
    if (!load) continue;
    load.shifts += 1;
    load.hours += hoursBySlot.get(a.slotId) ?? 0;
    if (a.isWeekendForAssignee) load.weekendShifts += 1;
    if (a.isHolidayForAssignee) load.holidayShifts += 1;
    if (a.isNightForAssignee) load.nightShifts += 1;
  }

  const perMember = [...loads.values()].sort((a, b) => a.memberName.localeCompare(b.memberName));
  const active = members.filter((m) => m.active);

  // A spread is only meaningful across people who could receive that kind of
  // shift at all. At a UTC day boundary a member in New York can never be given
  // a night slot, so counting them in the night spread would report a permanent
  // unfairness that no rota could fix.
  const canWork = (eligible: (m: Member, startUtc: string) => boolean) =>
    new Set(
      active
        .filter((m) => slots.some((s) => eligible(m, s.startUtc)))
        .map((m) => m.id),
    );

  const weekendCapable = canWork(isWeekendFor);
  const nightCapable = canWork(isNightFor);

  const shiftSpread = spread(perMember.map((l) => l.shifts));
  const weekendSpread = spread(
    perMember.filter((l) => weekendCapable.has(l.memberId)).map((l) => l.weekendShifts),
  );
  const nightSpread = spread(
    perMember.filter((l) => nightCapable.has(l.memberId)).map((l) => l.nightShifts),
  );

  return {
    perMember: perMember.map((l) => ({ ...l, hours: Math.round(l.hours * 100) / 100 })),
    shiftSpread,
    weekendSpread,
    nightSpread,
    spreadScore:
      Math.round(
        (shiftSpread * spreadWeights.shifts +
          weekendSpread * spreadWeights.weekend +
          nightSpread * spreadWeights.night) *
          100,
      ) / 100,
    openSlots,
  };
}

/** Max minus min. Zero means everyone carries the same amount. */
function spread(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return Math.max(...values) - Math.min(...values);
}
