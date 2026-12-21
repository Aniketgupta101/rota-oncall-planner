import { publicProcedure, router } from './procedures.ts';
import { rotaRouter } from '../modules/rota/rota.router.ts';

export const appRouter = router({
  health: publicProcedure.query(() => ({ status: 'ok' as const, time: new Date().toISOString() })),
  rota: rotaRouter,
});

export type AppRouter = typeof appRouter;
