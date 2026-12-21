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
} from '../domain/types.ts';
import { defaultWeights, type Weights } from '../domain/weights.ts';
import { indexHolidays } from '../time/calendar.ts';
import { FactsTable, type SlotFacts } from '../time/facts.ts';
import { buildFairnessReport } from '../fairness/report.ts';
import {
  blockedBy,
  emptyTally,
  type ConstraintContext,
  type ConstraintOptions,
  type Tally,
} from './constraints.ts';
import { scoreCandidate } from './scoring.ts';
import { buildSlots, slotDay, slotHours } from './slots.ts';

export type GenerateInput = {
  config: CoverageConfig;
  members: readonly Member[];
  holidays: readonly Holiday[];
  weights?: Weights;
};

/**
 * Deterministic greedy assignment: filter by the hard rules, score what is
 * left, take the cheapest, record why. Chosen over a constraint solver because
 * every choice can be explained to the lead in one sentence, which is what the
 * brief actually asks for.
 */
export function generateRota(input: GenerateInput): Rota {
  const weights = input.weights ?? defaultWeights;
  const slots = buildSlots(input.config);

  // Sorted by id so ties break the same way whatever order members arrive in.
  const members = [...input.members].sort((a, b) => a.id.localeCompare(b.id));
  const facts = FactsTable.build(members, slots, indexHolidays(input.holidays));
  const ctx: ConstraintContext = { config: input.config, facts };

  const tallies = new Map(members.map((m) => [m.id, emptyTally()] as const));
  const assignments = new Map<string, Assignment>();

  const byDifficulty = orderByDifficulty(slots, members, ctx);
  for (const slot of byDifficulty) {
    assignments.set(slot.id, assignSlot(slot, members, tallies, ctx, weights, {}));
  }

  // Second pass: an hour with nobody on call is worse than a flagged holiday
  // shift, so slots that nobody could take are retried with the holiday rule
  // relaxed. Every other hard rule still applies, and the result is marked so
  // the lead sees it rather than discovering it on the day.
  for (const slot of byDifficulty) {
    if (assignments.get(slot.id)?.memberId !== null) continue;
    // The retry's result is kept even when it also fails: its candidate notes
    // were produced with the final tallies and the holiday rule relaxed, so
    // they state the real reason the slot cannot be covered. Keeping the first
    // pass's notes would tell the lead "blocked by a public holiday" when the
    // actual blocker is something else entirely.
    assignments.set(
      slot.id,
      assignSlot(slot, members, tallies, ctx, weights, { allowHoliday: true }),
    );
  }

  const inSlotOrder = slots.map((slot) => {
    const assignment = assignments.get(slot.id);
    if (!assignment) throw new Error(`slot ${slot.id} was never visited`);
    return assignment;
  });

  return {
    config: input.config,
    slots,
    assignments: inSlotOrder,
    fairness: buildFairnessReport(members, slots, inSlotOrder, facts),
  };
}

/**
 * Hardest slots first: fewest eligible people, then the days that fall on the
 * most members' weekends. Filling easy weekdays first lets them consume the
 * fair share before the contested days are reached, which is the specific way
 * hand-made rotas go wrong.
 */
function orderByDifficulty(
  slots: readonly Slot[],
  members: readonly Member[],
  ctx: ConstraintContext,
): Slot[] {
  const fresh = emptyTally();
  const ranked = slots.map((slot) => {
    let eligible = 0;
    let weekendPressure = 0;
    for (const member of members) {
      if (blockedBy(member, slot, fresh, ctx) === null) eligible += 1;
      if (ctx.facts.for(member.id, slot).isWeekend) weekendPressure += 1;
    }
    return { slot, eligible, weekendPressure };
  });

  ranked.sort(
    (a, b) =>
      a.eligible - b.eligible ||
      b.weekendPressure - a.weekendPressure ||
      a.slot.index - b.slot.index,
  );
  return ranked.map((r) => r.slot);
}

function assignSlot(
  slot: Slot,
  members: readonly Member[],
  tallies: Map<string, Tally>,
  ctx: ConstraintContext,
  weights: Weights,
  options: ConstraintOptions,
): Assignment {
  const considered: CandidateNote[] = [];
  let best: { member: Member; facts: SlotFacts; cost: CostBreakdown } | null = null;

  for (const member of members) {
    const tally = tallies.get(member.id);
    if (!tally) continue;

    const blocked = blockedBy(member, slot, tally, ctx, options);
    if (blocked !== null) {
      considered.push({
        memberId: member.id,
        memberName: member.name,
        cost: null,
        blockedBy: blocked,
      });
      continue;
    }

    const facts = ctx.facts.for(member.id, slot);
    const cost = scoreCandidate(slot, facts, tally, weights);
    considered.push({
      memberId: member.id,
      memberName: member.name,
      cost: round(cost.total),
      blockedBy: null,
    });

    // Members are pre-sorted by id, so strict `<` keeps the tie-break stable.
    if (best === null || cost.total < best.cost.total) best = { member, facts, cost };
  }

  if (best === null) return openSlot(slot, considered);

  const { member, facts, cost } = best;
  const tally = tallies.get(member.id);
  if (!tally) throw new Error(`missing tally for ${member.id}`);

  const summary = explain(member, facts, tally, cost, considered, options.allowHoliday === true);

  tally.shifts += 1;
  tally.hours += slotHours(slot);
  if (facts.isWeekend) tally.weekendShifts += 1;
  if (facts.isNight) tally.nightShifts += 1;
  if (facts.holidayName) tally.holidayShifts += 1;
  tally.days.add(slotDay(slot, ctx.config.shiftsPerDay));
  tally.lastStartMs = DateTime.fromISO(slot.startUtc).toMillis();

  return {
    slotId: slot.id,
    memberId: member.id,
    reason: { summary, breakdown: roundBreakdown(cost), considered },
    localStartIso: facts.localStartIso,
    isWeekendForAssignee: facts.isWeekend,
    isHolidayForAssignee: facts.holidayName !== null,
    isNightForAssignee: facts.isNight,
  };
}

function openSlot(slot: Slot, considered: CandidateNote[]): Assignment {
  return {
    slotId: slot.id,
    memberId: null,
    reason: {
      summary: 'Left open: nobody could take this slot without breaking a hard rule.',
      breakdown: null,
      considered,
    },
    localStartIso: null,
    isWeekendForAssignee: false,
    isHolidayForAssignee: false,
    isNightForAssignee: false,
  };
}

/** A plain sentence a lead can read without knowing the cost function exists. */
function explain(
  member: Member,
  facts: SlotFacts,
  tally: Tally,
  cost: CostBreakdown,
  considered: readonly CandidateNote[],
  onHoliday: boolean,
): string {
  if (onHoliday) {
    return `${member.name}: assigned on their public holiday (${facts.holidayName}) because nobody else could cover this slot. Review this before the rota is published.`;
  }

  const rivals = considered.filter((c) => c.cost !== null && c.memberId !== member.id).length;
  const parts: string[] = [
    rivals === 0 ? 'the only person available' : `the lowest load of ${rivals + 1} available`,
  ];

  // Slots are filled hardest-first, not in date order, so these counts describe
  // the moment this slot was decided, not the state on this calendar day.
  parts.push(
    tally.shifts === 0
      ? 'held no shifts when this day was decided'
      : `held ${tally.shifts} shift${tally.shifts === 1 ? '' : 's'} when this day was decided`,
  );

  if (facts.isWeekend) {
    parts.push(
      tally.weekendShifts === 0
        ? 'and no weekend duty'
        : `including ${tally.weekendShifts} weekend${tally.weekendShifts === 1 ? '' : 's'}`,
    );
  }
  if (facts.isNight) parts.push('starts in their night hours, which counted against them');
  if (cost.restShortfall > 0) parts.push('short rest since their last shift');

  const local = DateTime.fromISO(facts.localStartIso, { setZone: true });
  return `${member.name}: ${parts.join('; ')}. Starts ${local.toFormat('EEE d LLL, HH:mm')} ${local.toFormat('ZZZZ')} their time.`;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

function roundBreakdown(cost: CostBreakdown): CostBreakdown {
  return {
    shiftsSoFar: round(cost.shiftsSoFar),
    weekendShifts: round(cost.weekendShifts),
    holidayShifts: round(cost.holidayShifts),
    nightShifts: round(cost.nightShifts),
    restShortfall: round(cost.restShortfall),
    total: round(cost.total),
  };
}
