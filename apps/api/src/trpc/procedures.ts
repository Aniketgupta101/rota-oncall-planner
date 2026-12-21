import { initTRPC, TRPCError } from '@trpc/server';
import type { Context } from './context.ts';

const t = initTRPC.context<Context>().create();

export const router = t.router;

/** No authentication required. */
export const publicProcedure = t.procedure;

/** Any signed-in user, lead or engineer. */
export const authedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.user) throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Sign in to continue.' });
  return next({ ctx: { ...ctx, user: ctx.user } });
});

/** Lead only. Managing members and generating the rota are lead actions. */
export const leadProcedure = authedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== 'lead') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Only a team lead can do this.' });
  }
  return next({ ctx });
});

/**
 * A signed-in engineer who has been linked to a member record. Anything acting
 * on "my shifts" needs this, because without a member id there is nothing to
 * act on.
 */
export const memberProcedure = authedProcedure.use(({ ctx, next }) => {
  const memberId = ctx.user.memberId;
  if (!memberId) {
    throw new TRPCError({
      code: 'FORBIDDEN',
      message: 'This account is not linked to a team member yet. Ask your lead to add you.',
    });
  }
  return next({ ctx: { ...ctx, user: { ...ctx.user, memberId } } });
});
