import { initTRPC, TRPCError } from '@trpc/server';
import type { Context } from './context.ts';

const t = initTRPC.context<Context>().create();

export const router = t.router;

/** No authentication required. */
export const publicProcedure = t.procedure;

/** Any signed-in user, lead or engineer. */
export const authedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Sign in to continue.' });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

/** Lead only: managing members and generating the rota are web-only actions. */
export const leadProcedure = authedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== 'lead') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Only a team lead can do this.' });
  }
  return next({ ctx });
});
