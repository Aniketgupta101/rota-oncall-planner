import { publicProcedure, router } from './trpc.ts';
import { rotaRouter } from './routers/rota.ts';

export const appRouter = router({
  health: publicProcedure.query(() => ({ status: 'ok' as const, time: new Date().toISOString() })),
  rota: rotaRouter,
});

export type AppRouter = typeof appRouter;
