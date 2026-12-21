import { initTRPC, TRPCError } from '@trpc/server';

export type AuthUser = {
  id: string;
  email: string;
  role: 'lead' | 'engineer';
  memberId: string | null;
};

export type Context = {
  user: AuthUser | null;
};

const t = initTRPC.context<Context>().create();

export const router = t.router;
export const publicProcedure = t.procedure;

export const authedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Sign in to continue.' });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

export const leadProcedure = authedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== 'lead') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Only a team lead can do this.' });
  }
  return next({ ctx });
});
