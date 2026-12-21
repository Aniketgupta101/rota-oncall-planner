import type {
  Assignment,
  CoverageConfig,
  FairnessReport,
  Holiday,
  Member,
  Slot,
} from './types.ts';
import { blockedBy, emptyTally, slotDay, type ConstraintContext, type Tally } from './constraints.ts';
import { buildFairnessReport } from './fairness.ts';
import { holidayFor, indexHolidays, isNightFor, isWeekendFor, localStart } from './time.ts';
import { slotHours } from './slots.ts';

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
  /** True when the swap creates no new hard-rule breach and leaves no slot open. */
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
 * does to fairness and coverage. Writes nothing; the API calls this for the
 * preview and again before committing an accepted swap.
 */
export function previewSwap(input: SwapInput): SwapImpact {
  const { slots, members, config } = input;
  const ctx: ConstraintContext = { config, holidays: indexHolidays(input.holidays) };

  const slotById = new Map(slots.map((s) => [s.id, s] as const));
  const memberById = new Map(members.map((m) => [m.id, m] as const));

  const a = input.assignments.find((x) => x.slotId === input.slotAId);
  const b = input.assignments.find((x) => x.slotId === input.slotBId);
  if (!a || !b) throw new Error('both shifts must exist in this rota');
  if (a.slotId === b.slotId) throw new Error('cannot swap a shift with itself');
  if (a.memberId === null || b.memberId === null) {
    throw new Error('cannot swap an unassigned shift');
  }
  if (a.memberId === b.memberId) throw new Error('both shifts already belong to the same person');

  const holderA = a.memberId;
  const holderB = b.memberId;

  const after = input.assignments.map((x) => {
    if (x.slotId === a.slotId) return reassign(x, holderB, slotById, memberById, ctx);
    if (x.slotId === b.slotId) return reassign(x, holderA, slotById, memberById, ctx);
    return x;
  });

  const before = buildFairnessReport(members, slots, input.assignments);
  const afterReport = buildFairnessReport(members, slots, after);
  const violations = findViolations(after, [a.slotId, b.slotId], slotById, memberById, ctx);

  return {
    before,
    after: afterReport,
    spreadChange: Math.round((afterReport.spreadScore - before.spreadScore) * 100) / 100,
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
  ctx: ConstraintContext,
): Assignment {
  const slot = slotById.get(assignment.slotId);
  const member = memberById.get(memberId);
  if (!slot || !member) throw new Error(`unknown slot or member for ${assignment.slotId}`);

  return {
    ...assignment,
    memberId,
    localStartIso: localStart(slot.startUtc, member.timezone).toISO(),
    isWeekendForAssignee: isWeekendFor(member, slot.startUtc),
    isHolidayForAssignee: holidayFor(member, slot.startUtc, ctx.holidays) !== null,
    isNightForAssignee: isNightFor(member, slot.startUtc),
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
    if (!assignment || assignment.memberId === null) continue;
    const slot = slotById.get(slotId);
    const member = memberById.get(assignment.memberId);
    if (!slot || !member) continue;

    const rule = blockedBy(member, slot, tallyExcluding(after, member.id, slotId, slotById, ctx), ctx);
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
  for (const x of assignments) {
    if (x.memberId !== memberId || x.slotId === skipSlotId) continue;
    const slot = slotById.get(x.slotId);
    if (!slot) continue;
    tally.shifts += 1;
    tally.hours += slotHours(slot);
    if (x.isWeekendForAssignee) tally.weekendShifts += 1;
    if (x.isHolidayForAssignee) tally.holidayShifts += 1;
    if (x.isNightForAssignee) tally.nightShifts += 1;
    tally.days.add(slotDay(slot, ctx.config.shiftsPerDay));
  }
  return tally;
}
