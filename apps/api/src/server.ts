import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { trpcServer } from '@hono/trpc-server';
import type { Database } from '@rota/db';
import { allowedOrigins } from './config/env.ts';
import { appRouter } from './trpc/router.ts';
import { createContextFactory } from './trpc/context.ts';
import type { Auth } from './modules/auth/auth.ts';

export type ServerDeps = {
  database: Database;
  auth: Auth;
};

/**
 * The Hono application, built from its dependencies rather than importing
 * them, so a test can drive the whole stack against an in-memory database
 * without binding a port or touching the real one.
 */
export function createServer({ database, auth }: ServerDeps) {
  const app = new Hono();
  const createContext = createContextFactory({ database, auth });

  // Reflect only origins on the allow-list. Echoing the request's origin would
  // defeat CORS entirely now that credentials are enabled.
  app.use(
    '*',
    cors({
      origin: (origin) => (allowedOrigins.includes(origin) ? origin : null),
      credentials: true,
      allowHeaders: ['content-type', 'authorization'],
      allowMethods: ['GET', 'POST', 'OPTIONS'],
    }),
  );

  app.get('/', (c) =>
    c.json({ service: 'rota-api', status: 'ok', health: '/health', trpc: '/trpc' }),
  );

  app.get('/health', (c) => c.json({ status: 'ok', time: new Date().toISOString() }));

  app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(c.req.raw));

  app.use(
    '/trpc/*',
    trpcServer({
      router: appRouter,
      endpoint: '/trpc',
      createContext: (_opts, c) => createContext(c.req.raw.headers),
    }),
  );

  return app;
}
