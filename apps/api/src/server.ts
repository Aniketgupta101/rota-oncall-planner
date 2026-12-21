import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { trpcServer } from '@hono/trpc-server';
import { allowedOrigins } from './config/env.ts';
import { appRouter } from './trpc/router.ts';
import { anonymousContext } from './trpc/context.ts';

/**
 * The Hono application. Kept separate from the process bootstrap in `index.ts`
 * so tests can call `app.request(...)` without binding a port.
 */
export function createServer() {
  const app = new Hono();

  // Reflect only origins on the allow-list. Returning the request's origin
  // unconditionally would defeat CORS entirely once credentials are enabled.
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
      createContext: () => anonymousContext(),
    }),
  );

  return app;
}

export const app = createServer();
