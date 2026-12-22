import { and, asc, eq, inArray, or } from 'drizzle-orm';
import {
  holidayFor,
  indexHolidays,
  isNightFor,
  isWeekendFor,
  previewSwap,
  type Assignment,
  type Holiday,
  type Member,
  type Slot,
} from '@rota/engine';
import { holidayCache, manualHoliday, member, rotaMonth, shift, swapRequest } from '@rota/db';
import type { Context } from '../../trpc/context.ts';

type Db = Context['db'];
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/**
 * Rebuilds the engine's view of a stored month.
 *
 * The engine owns every fairness and constraint decision, so a swap has to be
 * judged against the same structures that produced the rota in the first
 * place, not against a simplified copy.
 */
export async function loadMonthForEngine(db: Db | Tx, rotaMonthId: string) {
  const [stored] = await db.select().from(rotaMonth).where(eq(rotaMonth.id, rotaMonthId)).limit(1);
  if (!stored) throw new Error('That month no longer exists.');

  const shifts = await db
    .select()
    .from(shift)
    .where(eq(shift.rotaMonthId, rotaMonthId))
    .orderBy(asc(shift.startUtc));

  const memberRows = await db.select().from(member);
  const members: Member[] = memberRows.map((m) => ({
    id: m.id,
    name: m.name,
    countryCode: m.countryCode,
    timezone: m.timezone,
    active: m.active,
  }));

  const slots: Slot[] = shifts.map((s, index) => ({
    id: s.slotId,
    startUtc: s.startUtc.toISOString(),
    endUtc: s.endUtc.toISOString(),
    index,
  }));

  const assignments: Assignment[] = shifts.map((s) => ({
    slotId: s.slotId,
    memberId: s.memberId,
    reason: s.reason,
    localStartIso: null,
    isWeekendForAssignee: s.isWeekendForAssignee,
    isHolidayForAssignee: s.isHolidayForAssignee,
    isNightForAssignee: s.isNightForAssignee,
  }));

  const countries = [...new Set(memberRows.map((m) => m.countryCode))];
  const cached = countries.length
    ? await db
        .select()
        .from(holidayCache)
        .where(
          and(inArray(holidayCache.countryCode, countries), eq(holidayCache.year, stored.year)),
        )
    : [];
  const manual = await db.select().from(manualHoliday);

  const holidays: Holiday[] = [
    ...cached.map((h) => ({ countryCode: h.countryCode, date: h.date, name: h.name })),
    ...manual.map((h) => ({ countryCode: h.countryCode, date: h.date, name: h.name })),
  ];

  return {
    stored,
    shifts,
    members,
    slots,
    assignments,
    holidays,
    config: {
      year: stored.year,
      month: stored.month,
      referenceTimezone: stored.referenceTimezone,
      shiftsPerDay: stored.shiftsPerDay,
      maxConsecutiveDays: stored.maxConsecutiveDays,
    },
  };
}

/** Runs the engine's impact calculation for two stored shifts. Writes nothing. */
export async function computeImpact(db: Db | Tx, shiftAId: string, shiftBId: string) {
  const rows = await db
    .select()
    .from(shift)
    .where(inArray(shift.id, [shiftAId, shiftBId]));

  const a = rows.find((r) => r.id === shiftAId);
  const b = rows.find((r) => r.id === shiftBId);
  if (!a || !b) throw new Error('One of those shifts no longer exists.');
  if (a.rotaMonthId !== b.rotaMonthId) {
    throw new Error('Shifts can only be swapped within the same month.');
  }

  const month = await loadMonthForEngine(db, a.rotaMonthId);
  const impact = previewSwap({
    config: month.config,
    members: month.members,
    slots: month.slots,
    assignments: month.assignments,
    holidays: month.holidays,
    slotAId: a.slotId,
    slotBId: b.slotId,
  });

  return { impact, shiftA: a, shiftB: b, month };
}

/**
 * Applies an accepted swap.
 *
 * Everything is re-checked inside the transaction against the rota as it is
 * now, not as it was when the preview was shown. A rota can be regenerated, or
 * another swap accepted, between a request and its acceptance, and applying a
 * stale preview would silently break a hard rule.
 */
export async function applySwap(db: Db, swapId: string, actingMemberId: string) {
  return db.transaction(async (tx) => {
    const [request] = await tx
      .select()
      .from(swapRequest)
      .where(eq(swapRequest.id, swapId))
      .limit(1);

    if (!request) throw new Error('That swap request no longer exists.');
    if (request.targetId !== actingMemberId) {
      throw new Error('Only the engineer who was asked can accept this swap.');
    }
    if (request.status !== 'requested') {
      throw new Error(`This request has already been ${request.status}.`);
    }
    if (request.expiresAt.getTime() <= Date.now()) {
      await tx
        .update(swapRequest)
        .set({ status: 'expired', resolvedAt: new Date() })
        .where(eq(swapRequest.id, swapId));
      throw new Error('This request has expired.');
    }

    const { impact, shiftA, shiftB, month } = await computeImpact(
      tx,
      request.shiftAId,
      request.shiftBId,
    );

    // The two shifts must still belong to the two people who agreed.
    if (shiftA.memberId !== request.requesterId || shiftB.memberId !== request.targetId) {
      throw new Error('One of these shifts has changed hands since the request was made.');
    }
    if (!impact.allowed) {
      const first = impact.violations[0];
      throw new Error(
        first
          ? `This swap would break a rule: ${first.memberName} — ${first.rule}.`
          : 'This swap would leave a slot uncovered.',
      );
    }

    // The flags describe the shift from its assignee's point of view, so they
    // are recomputed for whoever now holds it. Carrying the old values over
    // would mislabel a weekend, a night or a holiday after every swap.
    const byId = new Map(month.members.map((m) => [m.id, m] as const));
    const requester = byId.get(request.requesterId);
    const target = byId.get(request.targetId);
    if (!requester || !target) throw new Error('One of those people is no longer on the team.');

    const holidayIndex = indexHolidays(month.holidays);
    const flagsFor = (person: Member, startUtc: Date) => {
      const iso = startUtc.toISOString();
      return {
        isWeekendForAssignee: isWeekendFor(person, iso),
        isNightForAssignee: isNightFor(person, iso),
        isHolidayForAssignee: holidayFor(person, iso, holidayIndex) !== null,
      };
    };

    await tx
      .update(shift)
      .set({ memberId: target.id, ...flagsFor(target, shiftA.startUtc) })
      .where(eq(shift.id, request.shiftAId));

    await tx
      .update(shift)
      .set({ memberId: requester.id, ...flagsFor(requester, shiftB.startUtc) })
      .where(eq(shift.id, request.shiftBId));

    await tx
      .update(rotaMonth)
      .set({ spreadScore: impact.after.spreadScore, openSlots: impact.after.openSlots })
      .where(eq(rotaMonth.id, shiftA.rotaMonthId));

    await tx
      .update(swapRequest)
      .set({ status: 'accepted', resolvedAt: new Date() })
      .where(eq(swapRequest.id, swapId));

    return { impact };
  });
}

export async function listSwapsFor(db: Db, memberId: string) {
  return db
    .select()
    .from(swapRequest)
    .where(or(eq(swapRequest.requesterId, memberId), eq(swapRequest.targetId, memberId)))
    .orderBy(asc(swapRequest.createdAt));
}
