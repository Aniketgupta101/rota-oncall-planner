import type { CoverageConfig, Member, Slot } from './types.ts';
import { holidayFor, type HolidayIndex } from './time.ts';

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

/** Day of the month a slot belongs to, counting from 1, in the reference zone. */
export function slotDay(slot: Slot, shiftsPerDay: number): number {
  return Math.floor(slot.index / shiftsPerDay) + 1;
}

/**
 * Length of the unbroken run of assigned days that would contain `day` if the
 * member took it. Used to enforce the consecutive-day cap.
 */
function runLengthWith(days: ReadonlySet<number>, day: number): number {
  let run = 1;
  for (let d = day - 1; days.has(d); d -= 1) run += 1;
  for (let d = day + 1; days.has(d); d += 1) run += 1;
  return run;
}

export type ConstraintContext = {
  config: CoverageConfig;
  holidays: HolidayIndex;
};

/**
 * Returns the name of the hard rule that rules this member out, or null if they
 * are eligible. Hard rules are never traded off against fairness.
 */
export function blockedBy(
  member: Member,
  slot: Slot,
  tally: Tally,
  ctx: ConstraintContext,
): string | null {
  if (!member.active) return 'inactive';

  const day = slotDay(slot, ctx.config.shiftsPerDay);
  if (tally.days.has(day)) return 'already on call that day';

  const holiday = holidayFor(member, slot.startUtc, ctx.holidays);
  if (holiday) return `public holiday in ${member.countryCode} (${holiday})`;

  if (runLengthWith(tally.days, day) > ctx.config.maxConsecutiveDays) {
    return `would exceed ${ctx.config.maxConsecutiveDays} consecutive days`;
  }

  return null;
}
