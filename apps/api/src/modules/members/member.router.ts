import { TRPCError } from '@trpc/server';
import { and, asc, eq, ne, sql } from 'drizzle-orm';
import { ids, member } from '@rota/db';
import { authedProcedure, leadProcedure, router } from '../../trpc/procedures.ts';
import type { Context } from '../../trpc/context.ts';
import { createMemberInput, memberIdInput, updateMemberInput } from './member.schemas.ts';

type Db = Context['db'];

export const memberRouter = router({
  /** Everyone signed in can see the team; only a lead can change it. */
  list: authedProcedure.query(async ({ ctx }) => {
    return ctx.db.select().from(member).orderBy(asc(member.name));
  }),

  create: leadProcedure.input(createMemberInput).mutation(async ({ ctx, input }) => {
    await assertEmailFree(ctx.db, input.email);

    const [created] = await ctx.db
      .insert(member)
      .values({ id: ids.member(), ...input, active: true })
      .returning();

    return created;
  }),

  update: leadProcedure.input(updateMemberInput).mutation(async ({ ctx, input }) => {
    const { id, ...changes } = input;
    if (changes.email) await assertEmailFree(ctx.db, changes.email, id);

    const [updated] = await ctx.db.update(member).set(changes).where(eq(member.id, id)).returning();

    if (!updated) throw new TRPCError({ code: 'NOT_FOUND', message: 'No such team member.' });
    return updated;
  }),

  /**
   * Deactivate rather than delete. A member who has held shifts is part of the
   * history of past rotas, and removing the row would orphan them.
   */
  deactivate: leadProcedure.input(memberIdInput).mutation(async ({ ctx, input }) => {
    const [updated] = await ctx.db
      .update(member)
      .set({ active: false })
      .where(eq(member.id, input.id))
      .returning();

    if (!updated) throw new TRPCError({ code: 'NOT_FOUND', message: 'No such team member.' });
    return updated;
  }),

  reactivate: leadProcedure.input(memberIdInput).mutation(async ({ ctx, input }) => {
    const [updated] = await ctx.db
      .update(member)
      .set({ active: true })
      .where(eq(member.id, input.id))
      .returning();

    if (!updated) throw new TRPCError({ code: 'NOT_FOUND', message: 'No such team member.' });
    return updated;
  }),
});

/** The unique index is case-insensitive, so the check must be too. */
async function assertEmailFree(db: Db, email: string, exceptId?: string) {
  const clash = await db
    .select({ id: member.id })
    .from(member)
    .where(
      exceptId
        ? and(sql`lower(${member.email}) = lower(${email})`, ne(member.id, exceptId))
        : sql`lower(${member.email}) = lower(${email})`,
    )
    .limit(1);

  if (clash.length > 0) {
    throw new TRPCError({
      code: 'CONFLICT',
      message: 'Someone on the team already uses that email address.',
    });
  }
}
