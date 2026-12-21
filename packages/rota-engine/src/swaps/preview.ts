import type {
  Assignment,
  CoverageConfig,
  FairnessReport,
  Holiday,
  Member,
  Slot,
} from '../domain/types.ts';
import { indexHolidays } from '../time/calendar.ts';
import { FactsTable } from '../time/facts.ts';
import { buildFairnessReport } from '../fairness/report.ts';
import {
  blockedBy,
  emptyTally,
  type ConstraintContext,
  type Tally,
} from '../scheduling/constraints.ts';
import { slotDay, slotHours } from '../scheduling/slots.ts';

export type SwapViolation = {
  slotId: string;
  memberId: string;
  memberName: string;
  rule: string;
};

export type SwapImpact = {
  before: FairnessReport;
  after: FairnessReport;
  /** Negative means the swap makes the month fairer. */
  spreadChange: number;
  violations: SwapViolation[];
  /** True when the swap breaks no hard rule and leaves no new slot uncovered. */
  allowed: boolean;
  coverageChange: number;
};

export type SwapInput = {
  config: CoverageConfig;
  members: readonly Member[];
  slots: readonly Slot[];
  assignments: readonly Assignment[];
  holidays: readonly Holiday[];
  slotAId: string;
  slotBId: string;
};

/**
 * Applies a hypothetical one-for-one exchange to a copy and reports what it
 * does to fairness and coverage. Writes nothing.
 *
 * The API calls this twice: once for the preview the engineer sees before
 * sending a request, and again against the current rota before committing an
 * accepted swap, so a stale preview cannot be applied.
 */
export function previewSwap(input: SwapInput): SwapImpact {
  const { slots, members, config } = input;
  const facts = FactsTable.build(members, slots, indexHolidays(input.holidays));
  const ctx: ConstraintContext = { config, facts };

  const slotById = new Map(slots.map((s) => [s.id, s] as const));
  const memberById = new Map(members.map((m) => [m.id, m] as const));

  const a = input.assignments.find((x) => x.slotId === input.slotAId);
  const b = input.assignments.find((x) => x.slotId === input.slotBId);
  if (!a || !b) throw new Error('both shifts must exist in this rota');
  if (a.slotId === b.slotId) throw new Error('cannot swap a shift with itself');
  if (a.memberId === null || b.memberId === null)
    throw new Error('cannot swap an unassigned shift');
  if (a.memberId === b.memberId) throw new Error('both shifts already belong to the same person');

  const holderA = a.memberId;
  const holderB = b.memberId;

  const after = input.assignments.map((x) => {
    if (x.slotId === a.slotId) return reassign(x, holderB, slotById, memberById, facts);
    if (x.slotId === b.slotId) return reassign(x, holderA, slotById, memberById, facts);
    return x;
  });

  const before = buildFairnessReport(members, slots, input.assignments, facts);
  const afterReport = buildFairnessReport(members, slots, after, facts);
  const violations = findViolations(after, [a.slotId, b.slotId], slotById, memberById, ctx);

  return {
    before,
    after: afterReport,
    spreadChange: round(afterReport.spreadScore - before.spreadScore),
    violations,
    allowed: violations.length === 0 && afterReport.openSlots <= before.openSlots,
    coverageChange: afterReport.openSlots - before.openSlots,
  };
}

function reassign(
  assignment: Assignment,
  memberId: string,
  slotById: ReadonlyMap<string, Slot>,
  memberById: ReadonlyMap<string, Member>,
  facts: FactsTable,
): Assignment {
  const slot = slotById.get(assignment.slotId);
  const member = memberById.get(memberId);
  if (!slot || !member) throw new Error(`unknown slot or member for ${assignment.slotId}`);

  const slotFacts = facts.for(memberId, slot);
  return {
    ...assignment,
    memberId,
    localStartIso: slotFacts.localStartIso,
    isWeekendForAssignee: slotFacts.isWeekend,
    isHolidayForAssignee: slotFacts.holidayName !== null,
    isNightForAssignee: slotFacts.isNight,
    reason: {
      summary: `Swapped to ${member.name} by agreement between the two engineers.`,
      breakdown: null,
      considered: [],
    },
  };
}

/** Re-checks the hard rules for the two touched slots against the post-swap rota. */
function findViolations(
  after: readonly Assignment[],
  touched: readonly string[],
  slotById: ReadonlyMap<string, Slot>,
  memberById: ReadonlyMap<string, Member>,
  ctx: ConstraintContext,
): SwapViolation[] {
  const violations: SwapViolation[] = [];

  for (const slotId of touched) {
    const assignment = after.find((x) => x.slotId === slotId);
    if (!assignment?.memberId) continue;
    const slot = slotById.get(slotId);
    const member = memberById.get(assignment.memberId);
    if (!slot || !member) continue;

    const tally = tallyExcluding(after, member.id, slotId, slotById, ctx);
    const rule = blockedBy(member, slot, tally, ctx);
    if (rule !== null) {
      violations.push({ slotId, memberId: member.id, memberName: member.name, rule });
    }
  }
  return violations;
}

/** The member's load from every assignment except the one being re-checked. */
function tallyExcluding(
  assignments: readonly Assignment[],
  memberId: string,
  skipSlotId: string,
  slotById: ReadonlyMap<string, Slot>,
  ctx: ConstraintContext,
): Tally {
  const tally = emptyTally();
  for (const assignment of assignments) {
    if (assignment.memberId !== memberId || assignment.slotId === skipSlotId) continue;
    const slot = slotById.get(assignment.slotId);
    if (!slot) continue;
    tally.shifts += 1;
    tally.hours += slotHours(slot);
    if (assignment.isWeekendForAssignee) tally.weekendShifts += 1;
    if (assignment.isHolidayForAssignee) tally.holidayShifts += 1;
    if (assignment.isNightForAssignee) tally.nightShifts += 1;
    tally.days.add(slotDay(slot, ctx.config.shiftsPerDay));
  }
  return tally;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
