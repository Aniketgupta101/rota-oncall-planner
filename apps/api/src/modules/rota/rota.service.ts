import { and, asc, eq, gte } from 'drizzle-orm';
import { generateRota, type Holiday, type Member } from '@rota/engine';
import { holidayCache, ids, manualHoliday, member, rotaMonth, shift } from '@rota/db';
import type { Context } from '../../trpc/context.ts';
import { resolveHolidays, type HolidayStore } from '../holidays/holiday.service.ts';
import type { CoverageInput } from './rota.schemas.ts';

type Db = Context['db'];

/** Reads and writes the holiday cache table through the resolver's interface. */
function cacheStore(db: Db): HolidayStore {
  return {
    async read(countryCode, year) {
      const rows = await db
        .select()
        .from(holidayCache)
        .where(and(eq(holidayCache.countryCode, countryCode), eq(holidayCache.year, year)));
      if (rows.length === 0) return null;

      return {
        holidays: rows.map((r) => ({ countryCode: r.countryCode, date: r.date, name: r.name })),
        source: rows[0]!.source,
      };
    },
    async write(_countryCode, year, holidays, source) {
      if (holidays.length === 0) return;
      await db
        .insert(holidayCache)
        .values(holidays.map((h) => ({ ...h, year, source })))
        .onConflictDoNothing();
    },
  };
}

async function loadManualHolidays(db: Db): Promise<Holiday[]> {
  const rows = await db.select().from(manualHoliday);
  return rows.map((r) => ({ countryCode: r.countryCode, date: r.date, name: r.name }));
}

async function loadActiveMembers(db: Db): Promise<Member[]> {
  const rows = await db
    .select()
    .from(member)
    .where(eq(member.active, true))
    .orderBy(asc(member.id));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    countryCode: r.countryCode,
    timezone: r.timezone,
    active: r.active,
  }));
}

/**
 * Generates a month and stores it, replacing any previous generation for the
 * same month. The engine is the only thing that decides assignments; this
 * function just supplies its inputs and persists its output.
 */
export async function generateAndStore(db: Db, config: CoverageInput) {
  const members = await loadActiveMembers(db);
  if (members.length === 0) {
    throw new Error('Add at least one active team member before generating a rota.');
  }

  const { holidays, coverage } = await resolveHolidays(
    members.map((m) => m.countryCode),
    config.year,
    { store: cacheStore(db), manual: await loadManualHolidays(db) },
  );

  const rota = generateRota({ config, members, holidays });

  const monthId = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: rotaMonth.id })
      .from(rotaMonth)
      .where(and(eq(rotaMonth.year, config.year), eq(rotaMonth.month, config.month)))
      .limit(1);

    const id = existing?.id ?? ids.rotaMonth();
    const row = {
      year: config.year,
      month: config.month,
      referenceTimezone: config.referenceTimezone,
      shiftsPerDay: config.shiftsPerDay,
      maxConsecutiveDays: config.maxConsecutiveDays,
      spreadScore: rota.fairness.spreadScore,
      openSlots: rota.fairness.openSlots,
      generatedAt: new Date(),
    };

    if (existing) {
      await tx.update(rotaMonth).set(row).where(eq(rotaMonth.id, id));
      // Regenerating replaces the month outright; keeping old shifts would
      // leave assignments that no longer match the stored fairness figures.
      await tx.delete(shift).where(eq(shift.rotaMonthId, id));
    } else {
      await tx.insert(rotaMonth).values({ id, ...row });
    }

    const slotById = new Map(rota.slots.map((s) => [s.id, s] as const));
    await tx.insert(shift).values(
      rota.assignments.map((a) => {
        const slot = slotById.get(a.slotId);
        if (!slot) throw new Error(`generated an assignment for unknown slot ${a.slotId}`);
        return {
          id: ids.shift(),
          rotaMonthId: id,
          slotId: a.slotId,
          startUtc: new Date(slot.startUtc),
          endUtc: new Date(slot.endUtc),
          memberId: a.memberId,
          reason: a.reason,
          isWeekendForAssignee: a.isWeekendForAssignee,
          isHolidayForAssignee: a.isHolidayForAssignee,
          isNightForAssignee: a.isNightForAssignee,
        };
      }),
    );

    return id;
  });

  return { monthId, rota, holidayCoverage: coverage };
}

/** The stored month, joined to member details the clients need for display. */
export async function readMonth(db: Db, year: number, month: number) {
  const [stored] = await db
    .select()
    .from(rotaMonth)
    .where(and(eq(rotaMonth.year, year), eq(rotaMonth.month, month)))
    .limit(1);

  if (!stored) return null;

  const shifts = await db
    .select({
      id: shift.id,
      slotId: shift.slotId,
      startUtc: shift.startUtc,
      endUtc: shift.endUtc,
      memberId: shift.memberId,
      memberName: member.name,
      memberTimezone: member.timezone,
      memberCountry: member.countryCode,
      reason: shift.reason,
      isWeekendForAssignee: shift.isWeekendForAssignee,
      isHolidayForAssignee: shift.isHolidayForAssignee,
      isNightForAssignee: shift.isNightForAssignee,
    })
    .from(shift)
    .leftJoin(member, eq(shift.memberId, member.id))
    .where(eq(shift.rotaMonthId, stored.id))
    .orderBy(asc(shift.startUtc));

  return { month: stored, shifts };
}

/** Upcoming shifts for one member, used by the mobile "my shifts" screen. */
export async function readUpcomingForMember(db: Db, memberId: string, from: Date) {
  return db
    .select({
      id: shift.id,
      slotId: shift.slotId,
      startUtc: shift.startUtc,
      endUtc: shift.endUtc,
      reason: shift.reason,
      isWeekendForAssignee: shift.isWeekendForAssignee,
      isHolidayForAssignee: shift.isHolidayForAssignee,
      isNightForAssignee: shift.isNightForAssignee,
    })
    .from(shift)
    .where(and(eq(shift.memberId, memberId), gte(shift.startUtc, from)))
    .orderBy(asc(shift.startUtc));
}
