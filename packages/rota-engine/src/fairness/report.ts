import type { Assignment, FairnessReport, Member, MemberLoad, Slot } from '../domain/types.ts';
import type { FactsTable } from '../time/facts.ts';
import { slotHours } from '../scheduling/slots.ts';

/** How much each spread counts toward the single headline number. */
const spreadWeights = { shifts: 1, weekend: 1.5, night: 1.5 } as const;

export function buildFairnessReport(
  members: readonly Member[],
  slots: readonly Slot[],
  assignments: readonly Assignment[],
  facts: FactsTable,
): FairnessReport {
  const hoursBySlot = new Map(slots.map((s) => [s.id, slotHours(s)] as const));
  const active = members.filter((m) => m.active);
  const loads = new Map<string, MemberLoad>(active.map((m) => [m.id, blankLoad(m)] as const));

  let openSlots = 0;
  for (const assignment of assignments) {
    if (assignment.memberId === null) {
      openSlots += 1;
      continue;
    }
    const load = loads.get(assignment.memberId);
    if (!load) continue;
    load.shifts += 1;
    load.hours += hoursBySlot.get(assignment.slotId) ?? 0;
    if (assignment.isWeekendForAssignee) load.weekendShifts += 1;
    if (assignment.isHolidayForAssignee) load.holidayShifts += 1;
    if (assignment.isNightForAssignee) load.nightShifts += 1;
  }

  const perMember = [...loads.values()].sort((a, b) => a.memberName.localeCompare(b.memberName));

  // A spread only means something across people who could receive that kind of
  // shift at all. At a UTC day boundary a member in New York can never start at
  // night, so counting them would report a permanent unfairness that no rota
  // could fix and make the headline number useless to the lead.
  const capable = (pick: (id: string, slot: Slot) => boolean) =>
    new Set(active.filter((m) => slots.some((s) => pick(m.id, s))).map((m) => m.id));

  const weekendCapable = capable((id, slot) => facts.for(id, slot).isWeekend);
  const nightCapable = capable((id, slot) => facts.for(id, slot).isNight);

  const shiftSpread = spread(perMember.map((l) => l.shifts));
  const weekendSpread = spread(
    perMember.filter((l) => weekendCapable.has(l.memberId)).map((l) => l.weekendShifts),
  );
  const nightSpread = spread(
    perMember.filter((l) => nightCapable.has(l.memberId)).map((l) => l.nightShifts),
  );

  return {
    perMember: perMember.map((l) => ({ ...l, hours: round(l.hours) })),
    shiftSpread,
    weekendSpread,
    nightSpread,
    spreadScore: round(
      shiftSpread * spreadWeights.shifts +
        weekendSpread * spreadWeights.weekend +
        nightSpread * spreadWeights.night,
    ),
    openSlots,
  };
}

function blankLoad(member: Member): MemberLoad {
  return {
    memberId: member.id,
    memberName: member.name,
    shifts: 0,
    weekendShifts: 0,
    holidayShifts: 0,
    nightShifts: 0,
    hours: 0,
  };
}

/** Max minus min. Zero means everyone carries the same amount. */
function spread(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return Math.max(...values) - Math.min(...values);
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
