import { publicProcedure, router } from './procedures.ts';
import { memberRouter } from '../modules/members/member.router.ts';
import { rotaRouter } from '../modules/rota/rota.router.ts';
import { swapRouter } from '../modules/rota/swap.router.ts';

export const appRouter = router({
  health: publicProcedure.query(() => ({ status: 'ok' as const, time: new Date().toISOString() })),

  /** Who am I, and what may I do. The clients use this to pick their shell. */
  me: publicProcedure.query(({ ctx }) => ctx.user),

  members: memberRouter,
  rota: rotaRouter,
  swaps: swapRouter,
});

export type AppRouter = typeof appRouter;
