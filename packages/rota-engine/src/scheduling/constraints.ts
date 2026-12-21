import type { CoverageConfig, Member, Slot } from '../domain/types.ts';
import type { FactsTable } from '../time/facts.ts';
import { slotDay } from './slots.ts';

/** Running totals kept for one member while a month is being assigned. */
export type Tally = {
  shifts: number;
  weekendShifts: number;
  holidayShifts: number;
  nightShifts: number;
  hours: number;
  /** Day-of-month numbers already assigned, in the reference zone. */
  days: Set<number>;
  lastStartMs: number | null;
};

export function emptyTally(): Tally {
  return {
    shifts: 0,
    weekendShifts: 0,
    holidayShifts: 0,
    nightShifts: 0,
    hours: 0,
    days: new Set<number>(),
    lastStartMs: null,
  };
}

export type ConstraintContext = {
  config: CoverageConfig;
  facts: FactsTable;
};

export type ConstraintOptions = {
  /**
   * Set only on the fallback pass over slots nobody could cover. A flagged
   * holiday shift is better than an uncovered hour of on-call, but it must be
   * visible rather than quietly allowed, so the normal pass never sets this.
   */
  allowHoliday?: boolean;
};

/**
 * The hard rules. These are never traded off against fairness: a candidate who
 * fails one is removed from the running, and if that empties the list the slot
 * is left open rather than filled by breaking a rule.
 *
 * Returns the rule that rules the member out, phrased for a human, or null if
 * they are eligible.
 */
export function blockedBy(
  member: Member,
  slot: Slot,
  tally: Tally,
  ctx: ConstraintContext,
  options: ConstraintOptions = {},
): string | null {
  if (!member.active) return 'not an active member';

  const day = slotDay(slot, ctx.config.shiftsPerDay);
  if (tally.days.has(day)) return 'already on call that day';

  const holiday = ctx.facts.for(member.id, slot).holidayName;
  if (holiday && !options.allowHoliday) {
    return `public holiday in ${member.countryCode} (${holiday})`;
  }

  if (runLengthWith(tally.days, day) > ctx.config.maxConsecutiveDays) {
    return `would exceed ${ctx.config.maxConsecutiveDays} consecutive day${
      ctx.config.maxConsecutiveDays === 1 ? '' : 's'
    }`;
  }

  return null;
}

/**
 * Length of the unbroken run of assigned days that would contain `day` if the
 * member took it, counting outwards in both directions.
 */
function runLengthWith(days: ReadonlySet<number>, day: number): number {
  let run = 1;
  for (let d = day - 1; days.has(d); d -= 1) run += 1;
  for (let d = day + 1; days.has(d); d += 1) run += 1;
  return run;
}
