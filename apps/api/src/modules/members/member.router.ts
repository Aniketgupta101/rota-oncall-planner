import { TRPCError } from '@trpc/server';
import { and, asc, eq, ne, sql } from 'drizzle-orm';
import { ids, member } from '@rota/db';
import { authedProcedure, leadProcedure, router } from '../../trpc/procedures.ts';
import type { Context } from '../../trpc/context.ts';
import {
  bootstrapTeamInput,
  createMemberInput,
  memberIdInput,
  updateMemberInput,
} from './member.schemas.ts';

type Db = Context['db'];

export const memberRouter = router({
  /** Everyone signed in can see the team; only a lead can change it. */
  list: authedProcedure.query(async ({ ctx }) => {
    return ctx.db.select().from(member).orderBy(asc(member.name));
  }),

  /**
   * True while nobody is on the team yet. A fresh database has no lead, and
   * only a lead can add members, so the first person to sign in is offered
   * setup instead of an app they cannot use.
   */
  teamEmpty: authedProcedure.query(async ({ ctx }) => {
    const [someone] = await ctx.db.select({ id: member.id }).from(member).limit(1);
    return someone === undefined;
  }),

  /**
   * Creates the team's first member: the caller, as lead.
   *
   * Refused the moment anyone is on the team, which is the property that
   * matters — nobody can make themselves lead of a team that already exists.
   * Two people signing up simultaneously on an empty database could both pass
   * the check and end up as leads of the team they are both starting; that is
   * benign, and the unique email index still stops one person doing it twice.
   */
  bootstrap: authedProcedure.input(bootstrapTeamInput).mutation(async ({ ctx, input }) => {
    const [someone] = await ctx.db.select({ id: member.id }).from(member).limit(1);
    if (someone) {
      throw new TRPCError({
        code: 'CONFLICT',
        message: 'This team already has members. Ask a lead to add you.',
      });
    }

    const [created] = await ctx.db
      .insert(member)
      .values({
        id: ids.member(),
        name: input.name,
        email: ctx.user.email,
        countryCode: input.countryCode,
        timezone: input.timezone,
        role: 'lead',
        active: true,
        // Linked here rather than on next sign-in, so the lead can act at once.
        userId: ctx.user.id,
      })
      .returning();

    if (!created) {
      throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Could not start the team.' });
    }
    return created;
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
