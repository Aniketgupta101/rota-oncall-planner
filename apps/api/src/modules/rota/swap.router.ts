import { TRPCError } from '@trpc/server';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { ids, member, shift, swapRequest } from '@rota/db';
import { memberProcedure, router } from '../../trpc/procedures.ts';
import { applySwap, computeImpact, listSwapsFor } from './swap.service.ts';

/** A request stays open for a week, or until its shift starts, whichever is first. */
const defaultWindowDays = 7;

const pairInput = z.object({
  myShiftId: z.string().min(1),
  theirShiftId: z.string().min(1),
});

function fail(error: unknown): never {
  throw new TRPCError({
    code: 'BAD_REQUEST',
    message: error instanceof Error ? error.message : 'That swap could not be processed.',
  });
}

export const swapRouter = router({
  /**
   * What the swap would do, before anything is sent. Computed by the engine in
   * the API; the clients only display it.
   */
  preview: memberProcedure.input(pairInput).query(async ({ ctx, input }) => {
    const mine = await ctx.db.select().from(shift).where(eq(shift.id, input.myShiftId)).limit(1);

    if (mine[0]?.memberId !== ctx.user.memberId) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'That is not your shift.' });
    }

    try {
      const { impact } = await computeImpact(ctx.db, input.myShiftId, input.theirShiftId);
      return impact;
    } catch (error) {
      return fail(error);
    }
  }),

  request: memberProcedure
    .input(pairInput.extend({ message: z.string().trim().max(280).optional() }))
    .mutation(async ({ ctx, input }) => {
      const rows = await ctx.db
        .select()
        .from(shift)
        .where(inArray(shift.id, [input.myShiftId, input.theirShiftId]));

      const mine = rows.find((r) => r.id === input.myShiftId);
      const theirs = rows.find((r) => r.id === input.theirShiftId);

      if (!mine || !theirs) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'One of those shifts does not exist.' });
      }
      if (mine.memberId !== ctx.user.memberId) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'That is not your shift.' });
      }
      if (!theirs.memberId) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That shift has nobody on it, so there is nobody to agree to a swap.',
        });
      }
      if (theirs.memberId === ctx.user.memberId) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Both of those shifts are already yours.',
        });
      }

      // Refuse to send something that could not be applied anyway.
      let impact;
      try {
        ({ impact } = await computeImpact(ctx.db, input.myShiftId, input.theirShiftId));
      } catch (error) {
        return fail(error);
      }

      if (!impact.allowed) {
        const first = impact.violations[0];
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: first
            ? `This swap would break a rule: ${first.memberName} — ${first.rule}.`
            : 'This swap would leave a slot uncovered.',
        });
      }

      const expiresAt = new Date(
        Math.min(
          Date.now() + defaultWindowDays * 86_400_000,
          new Date(mine.startUtc).getTime(),
          new Date(theirs.startUtc).getTime(),
        ),
      );

      if (expiresAt.getTime() <= Date.now()) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'One of those shifts has already started.',
        });
      }

      try {
        const [created] = await ctx.db
          .insert(swapRequest)
          .values({
            id: ids.swap(),
            shiftAId: mine.id,
            shiftBId: theirs.id,
            requesterId: ctx.user.memberId,
            targetId: theirs.memberId,
            status: 'requested',
            message: input.message ?? null,
            previewImpact: {
              spreadChange: impact.spreadChange,
              coverageChange: impact.coverageChange,
              allowed: impact.allowed,
              violations: impact.violations.map((v) => ({
                slotId: v.slotId,
                memberName: v.memberName,
                rule: v.rule,
              })),
            },
            expiresAt,
          })
          .returning();
        return created;
      } catch {
        // The partial unique indexes allow only one open request per shift, so
        // a clash here is a real conflict rather than a validation slip.
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'One of these shifts already has a swap request waiting.',
        });
      }
    }),

  respond: memberProcedure
    .input(z.object({ swapId: z.string().min(1), accept: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      if (!input.accept) {
        const [rejected] = await ctx.db
          .update(swapRequest)
          .set({ status: 'rejected', resolvedAt: new Date() })
          .where(
            and(
              eq(swapRequest.id, input.swapId),
              eq(swapRequest.targetId, ctx.user.memberId),
              eq(swapRequest.status, 'requested'),
            ),
          )
          .returning();

        if (!rejected) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'That request is not yours to answer, or it is no longer open.',
          });
        }
        return rejected;
      }

      try {
        return await applySwap(ctx.db, input.swapId, ctx.user.memberId);
      } catch (error) {
        return fail(error);
      }
    }),

  cancel: memberProcedure
    .input(z.object({ swapId: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const [cancelled] = await ctx.db
        .update(swapRequest)
        .set({ status: 'cancelled', resolvedAt: new Date() })
        .where(
          and(
            eq(swapRequest.id, input.swapId),
            eq(swapRequest.requesterId, ctx.user.memberId),
            eq(swapRequest.status, 'requested'),
          ),
        )
        .returning();

      if (!cancelled) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That request is not yours to cancel, or it is no longer open.',
        });
      }
      return cancelled;
    }),

  /** Everything involving me, incoming and outgoing, with the shift details. */
  mine: memberProcedure.query(async ({ ctx }) => {
    const requests = await listSwapsFor(ctx.db, ctx.user.memberId);
    if (requests.length === 0) return [];

    const shiftIds = requests.flatMap((r) => [r.shiftAId, r.shiftBId]);
    const shifts = await ctx.db.select().from(shift).where(inArray(shift.id, shiftIds));
    const members = await ctx.db.select().from(member);

    const shiftById = new Map(shifts.map((s) => [s.id, s] as const));
    const memberById = new Map(members.map((m) => [m.id, m] as const));

    return requests.map((r) => ({
      id: r.id,
      status: r.status,
      message: r.message,
      createdAt: r.createdAt,
      expiresAt: r.expiresAt,
      previewImpact: r.previewImpact,
      direction:
        r.requesterId === ctx.user.memberId ? ('outgoing' as const) : ('incoming' as const),
      requesterName: memberById.get(r.requesterId)?.name ?? 'Unknown',
      targetName: memberById.get(r.targetId)?.name ?? 'Unknown',
      myShift: shiftById.get(r.requesterId === ctx.user.memberId ? r.shiftAId : r.shiftBId) ?? null,
      theirShift:
        shiftById.get(r.requesterId === ctx.user.memberId ? r.shiftBId : r.shiftAId) ?? null,
    }));
  }),
});
