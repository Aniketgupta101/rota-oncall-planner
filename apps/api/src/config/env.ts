import { z } from 'zod';

const devSecret = 'dev-only-insecure-secret-change-me';

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),
  /** Comma-separated list of origins allowed to call this API. */
  WEB_ORIGIN: z.string().min(1).default('http://localhost:3000'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  /** Postgres connection string. Empty falls back to local PGlite. */
  DATABASE_URL: z.string().optional(),
  BETTER_AUTH_SECRET: z.string().min(1).default(devSecret),
  BETTER_AUTH_URL: z.string().url().default('http://localhost:3001'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
  throw new Error(`Invalid environment:\n${issues}`);
}

export const env = parsed.data;

// A development placeholder reaching production would make every session
// forgeable, so refuse to start rather than run insecurely.
if (env.NODE_ENV === 'production') {
  if (env.BETTER_AUTH_SECRET === devSecret) {
    throw new Error('BETTER_AUTH_SECRET must be set to a real secret in production');
  }
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL must be set in production; local PGlite is not durable there');
  }
}

export const allowedOrigins = env.WEB_ORIGIN.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export const isProduction = env.NODE_ENV === 'production';
