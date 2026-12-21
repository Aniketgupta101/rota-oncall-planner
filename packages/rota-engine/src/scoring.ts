import { DateTime } from 'luxon';
import type { CostBreakdown, Member, Slot, Weights } from './types.ts';
import type { Tally } from './constraints.ts';
import { isNightFor, isWeekendFor } from './time.ts';

/** Rest is only rewarded up to this many days; beyond it, extra rest is equal. */
const restCapDays = 3;

/**
 * Lower cost wins. Every term is "how much has this person already carried",
 * so the cheapest candidate is the one who has carried least of what this
 * particular slot demands.
 */
export function scoreCandidate(
  member: Member,
  slot: Slot,
  tally: Tally,
  weights: Weights,
): CostBreakdown {
  const weekend = isWeekendFor(member, slot.startUtc);
  const night = isNightFor(member, slot.startUtc);

  const shiftsSoFar = tally.shifts * weights.shiftsSoFar;
  const weekendShifts = weekend ? tally.weekendShifts * weights.weekendShifts : 0;
  const holidayShifts = tally.holidayShifts * weights.holidayShifts;
  // Only how many nights this person has already carried. Charging a flat
  // penalty per night slot instead would permanently favour whoever lives in a
  // zone where the handover never lands at night, and skew total shift counts.
  const nightShifts = night ? tally.nightShifts * weights.nightShifts : 0;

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

/** 0 when well rested, rising as the gap since the last shift shrinks. */
function restShortfallFor(slot: Slot, tally: Tally): number {
  if (tally.lastStartMs === null) return 0;
  const startMs = DateTime.fromISO(slot.startUtc).toMillis();
  const gapDays = (startMs - tally.lastStartMs) / 86_400_000;
  if (gapDays >= restCapDays) return 0;
  return restCapDays - Math.max(gapDays, 0);
}
