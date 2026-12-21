import { DateTime } from 'luxon';
import type { CostBreakdown, Slot } from '../domain/types.ts';
import type { Weights } from '../domain/weights.ts';
import type { SlotFacts } from '../time/facts.ts';
import type { Tally } from './constraints.ts';

/** Rest is only rewarded up to this gap; beyond it extra rest counts the same. */
const restCapDays = 3;

/**
 * Lower cost wins.
 *
 * Every term answers "how much of what this slot demands has this person
 * already carried", so the cheapest candidate is the one who has carried least
 * of it. Nothing here is a veto — the hard rules in `constraints.ts` do that.
 */
export function scoreCandidate(
  slot: Slot,
  facts: SlotFacts,
  tally: Tally,
  weights: Weights,
): CostBreakdown {
  const shiftsSoFar = tally.shifts * weights.shiftsSoFar;
  const weekendShifts = facts.isWeekend ? tally.weekendShifts * weights.weekendShifts : 0;
  const holidayShifts = tally.holidayShifts * weights.holidayShifts;

  // Counts only nights already carried. Charging a flat penalty per night slot
  // instead permanently favours whoever lives where the handover never lands at
  // night, which skewed total shift counts badly enough to be visible.
  const nightShifts = facts.isNight ? tally.nightShifts * weights.nightShifts : 0;

  const restShortfall = restShortfallFor(slot, tally) * weights.restShortfall;

  return {
    shiftsSoFar,
    weekendShifts,
    holidayShifts,
    nightShifts,
    restShortfall,
    total: shiftsSoFar + weekendShifts + holidayShifts + nightShifts + restShortfall,
  };
}

/** Zero when well rested, rising as the gap since the last shift shrinks. */
function restShortfallFor(slot: Slot, tally: Tally): number {
  if (tally.lastStartMs === null) return 0;
  const gapDays = (DateTime.fromISO(slot.startUtc).toMillis() - tally.lastStartMs) / 86_400_000;
  if (gapDays >= restCapDays) return 0;
  return restCapDays - Math.max(gapDays, 0);
}
