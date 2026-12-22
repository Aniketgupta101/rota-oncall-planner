import { createDatabase, migrate } from '@rota/db';
import { env } from './config/env.ts';
import { createAuth } from './modules/auth/auth.ts';
import { createServer } from './server.ts';
import { allowedOrigins, isProduction } from './config/env.ts';

const database = createDatabase(env.DATABASE_URL);
await migrate(database);

const auth = createAuth(database, {
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: allowedOrigins,
  crossSite: isProduction,
});

const app = createServer({ database, auth });

export default { port: env.PORT, fetch: app.fetch };
