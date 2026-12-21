import { env } from './config/env.ts';
import { app } from './server.ts';

export default { port: env.PORT, fetch: app.fetch };
