import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { trpcServer } from '@hono/trpc-server';
import { allowedOrigins, env } from './env.ts';
import { appRouter } from './router.ts';
import type { Context } from './trpc.ts';

const app = new Hono();

app.use(
  '/trpc/*',
  cors({
    origin: (origin) => (allowedOrigins.includes(origin) ? origin : null),
    credentials: true,
  }),
);

app.get('/health', (c) => c.json({ status: 'ok', time: new Date().toISOString() }));

app.use(
  '/trpc/*',
  trpcServer({
    router: appRouter,
    endpoint: '/trpc',
    createContext: (): Context => ({ user: null }),
  }),
);

export default { port: env.PORT, fetch: app.fetch };
export { app };
