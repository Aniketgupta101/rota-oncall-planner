import { TRPCError } from '@trpc/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { ids, manualHoliday, member } from '@rota/db';
import { authedProcedure, leadProcedure, memberProcedure, router } from '../../trpc/procedures.ts';
import { resolveHolidays } from '../holidays/holiday.service.ts';
import { coverageInput, manualHolidayInput, monthInput } from './rota.schemas.ts';
import { generateAndStore, readMonth, readUpcomingForMember } from './rota.service.ts';

export const rotaRouter = router({
  /** The stored month, or null if it has not been generated yet. */
  month: authedProcedure.input(monthInput).query(async ({ ctx, input }) => {
    return readMonth(ctx.db, input.year, input.month);
  }),

  generate: leadProcedure.input(coverageInput).mutation(async ({ ctx, input }) => {
    try {
      const { monthId, rota, holidayCoverage } = await generateAndStore(ctx.db, input);
      return {
        monthId,
        fairness: rota.fairness,
        holidayCoverage,
        assignments: rota.assignments.length,
      };
    } catch (error) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: error instanceof Error ? error.message : 'Could not generate the rota.',
      });
    }
  }),

  myUpcomingShifts: memberProcedure.query(async ({ ctx }) => {
    return readUpcomingForMember(ctx.db, ctx.user.memberId, new Date());
  }),

  /** What the lead needs to know about holiday data quality for this team. */
  holidayCoverage: authedProcedure.input(monthInput).query(async ({ ctx, input }) => {
    const rows = await ctx.db
      .select({ countryCode: member.countryCode })
      .from(member)
      .where(eq(member.active, true));

    const codes = [...new Set(rows.map((r) => r.countryCode))];
    if (codes.length === 0) return [];

    const { coverage } = await resolveHolidays(codes, input.year);
    return coverage;
  }),

  listManualHolidays: authedProcedure.query(async ({ ctx }) => {
    return ctx.db.select().from(manualHoliday);
  }),

  addManualHoliday: leadProcedure.input(manualHolidayInput).mutation(async ({ ctx, input }) => {
    const [created] = await ctx.db
      .insert(manualHoliday)
      .values({ id: ids.manualHoliday(), ...input, createdBy: ctx.user.memberId })
      .onConflictDoNothing()
      .returning();

    if (!created) {
      throw new TRPCError({
        code: 'CONFLICT',
        message: 'That date is already recorded for this country.',
      });
    }
    return created;
  }),

  removeManualHoliday: leadProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.delete(manualHoliday).where(eq(manualHoliday.id, input.id));
      return { ok: true };
    }),
});
