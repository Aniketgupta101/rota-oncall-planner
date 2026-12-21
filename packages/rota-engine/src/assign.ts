import { DateTime } from 'luxon';
import type {
  Assignment,
  CandidateNote,
  CostBreakdown,
  CoverageConfig,
  Holiday,
  Member,
  Rota,
  Slot,
  Weights,
} from './types.ts';
import { defaultWeights } from './types.ts';
import { blockedBy, emptyTally, type ConstraintContext, type Tally } from './constraints.ts';
import { scoreCandidate } from './scoring.ts';
import { buildSlots, slotHours } from './slots.ts';
import { holidayFor, indexHolidays, isNightFor, isWeekendFor, localStart } from './time.ts';
import { buildFairnessReport } from './fairness.ts';

export type GenerateInput = {
  config: CoverageConfig;
  members: readonly Member[];
  holidays: readonly Holiday[];
  weights?: Weights;
};

export function generateRota(input: GenerateInput): Rota {
  const weights = input.weights ?? defaultWeights;
  const ctx: ConstraintContext = {
    config: input.config,
    holidays: indexHolidays(input.holidays),
  };

  const slots = buildSlots(input.config);
  const members = [...input.members].sort((a, b) => a.id.localeCompare(b.id));
  const tallies = new Map<string, Tally>(members.map((m) => [m.id, emptyTally()]));

  const byId = new Map(slots.map((s) => [s.id, s] as const));
  const assignments = new Map<string, Assignment>();

  for (const slot of orderByDifficulty(slots, members, ctx)) {
    assignments.set(slot.id, assignSlot(slot, members, tallies, ctx, weights));
  }

  const ordered = slots.map((s) => {
    const a = assignments.get(s.id);
    if (!a) throw new Error(`slot ${s.id} was never visited`);
    return a;
  });

  return {
    config: input.config,
    slots: [...byId.values()],
    assignments: ordered,
    fairness: buildFairnessReport(members, slots, ordered),
  };
}

/**
 * Hardest slots first: the ones with fewest eligible people, then the ones that
 * land on the most members' weekends. Filling easy weekdays first would let
 * them eat the fair share before the contested days are reached.
 */
function orderByDifficulty(
  slots: readonly Slot[],
  members: readonly Member[],
  ctx: ConstraintContext,
): Slot[] {
  const fresh = emptyTally();
  const scored = slots.map((slot) => {
    let eligible = 0;
    let weekendPressure = 0;
    for (const m of members) {
      if (blockedBy(m, slot, fresh, ctx) === null) eligible += 1;
      if (isWeekendFor(m, slot.startUtc)) weekendPressure += 1;
    }
    return { slot, eligible, weekendPressure };
  });

  scored.sort(
    (a, b) =>
      a.eligible - b.eligible ||
      b.weekendPressure - a.weekendPressure ||
      a.slot.index - b.slot.index,
  );
  return scored.map((s) => s.slot);
}

function assignSlot(
  slot: Slot,
  members: readonly Member[],
  tallies: Map<string, Tally>,
  ctx: ConstraintContext,
  weights: Weights,
): Assignment {
  const considered: CandidateNote[] = [];
  let best: { member: Member; cost: CostBreakdown } | null = null;

  for (const member of members) {
    const tally = tallies.get(member.id);
    if (!tally) continue;

    const blocked = blockedBy(member, slot, tally, ctx);
    if (blocked !== null) {
      considered.push({
        memberId: member.id,
        memberName: member.name,
        cost: null,
        blockedBy: blocked,
      });
      continue;
    }

    const cost = scoreCandidate(member, slot, tally, weights);
    considered.push({
      memberId: member.id,
      memberName: member.name,
      cost: round(cost.total),
      blockedBy: null,
    });

    // Members are pre-sorted by id, so a strict `<` gives a stable tie-break.
    if (best === null || cost.total < best.cost.total) best = { member, cost };
  }

  if (best === null) {
    return {
      slotId: slot.id,
      memberId: null,
      reason: {
        summary: 'No one could take this slot without breaking a hard rule.',
        breakdown: null,
        considered,
      },
      localStartIso: null,
      isWeekendForAssignee: false,
      isHolidayForAssignee: false,
      isNightForAssignee: false,
    };
  }

  const { member, cost } = best;
  const weekend = isWeekendFor(member, slot.startUtc);
  const night = isNightFor(member, slot.startUtc);
  const tally = tallies.get(member.id);
  if (!tally) throw new Error(`missing tally for ${member.id}`);

  const summary = explain(member, slot, tally, cost, weekend, night, considered);

  tally.shifts += 1;
  tally.hours += slotHours(slot);
  if (weekend) tally.weekendShifts += 1;
  if (night) tally.nightShifts += 1;
  tally.days.add(Math.floor(slot.index / ctx.config.shiftsPerDay) + 1);
  tally.lastStartMs = DateTime.fromISO(slot.startUtc).toMillis();

  return {
    slotId: slot.id,
    memberId: member.id,
    reason: { summary, breakdown: roundBreakdown(cost), considered },
    localStartIso: localStart(slot.startUtc, member.timezone).toISO(),
    isWeekendForAssignee: weekend,
    isHolidayForAssignee: holidayFor(member, slot.startUtc, ctx.holidays) !== null,
    isNightForAssignee: night,
  };
}

/** A plain sentence a lead can read without knowing the cost function. */
function explain(
  member: Member,
  slot: Slot,
  tally: Tally,
  cost: CostBreakdown,
  weekend: boolean,
  night: boolean,
  considered: readonly CandidateNote[],
): string {
  const local = localStart(slot.startUtc, member.timezone);
  const parts: string[] = [];

  const rivals = considered.filter((c) => c.cost !== null && c.memberId !== member.id);
  if (rivals.length === 0) {
    parts.push('only person available');
  } else {
    parts.push(`lowest load score of ${rivals.length + 1} available`);
  }

  // Slots are filled hardest-first, not in date order, so these counts describe
  // the moment this slot was decided rather than the state on this calendar day.
  parts.push(
    tally.shifts === 0
      ? 'held no shifts when this day was decided'
      : `held ${tally.shifts} shift${tally.shifts === 1 ? '' : 's'} when this day was decided`,
  );
  if (weekend) {
    parts.push(
      tally.weekendShifts === 0
        ? 'and no weekend duty'
        : `including ${tally.weekendShifts} weekend${tally.weekendShifts === 1 ? '' : 's'}`,
    );
  }
  if (night) parts.push('starts in their night hours, so this was a penalty');
  if (cost.restShortfall > 0) parts.push('short rest since their last shift');

  return `${member.name}: ${parts.join('; ')}. Starts ${local.toFormat('EEE d LLL, HH:mm')} ${local.toFormat('ZZZZ')}.`;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

function roundBreakdown(c: CostBreakdown): CostBreakdown {
  return {
    shiftsSoFar: round(c.shiftsSoFar),
    weekendShifts: round(c.weekendShifts),
    holidayShifts: round(c.holidayShifts),
    nightShifts: round(c.nightShifts),
    restShortfall: round(c.restShortfall),
    total: round(c.total),
  };
}
