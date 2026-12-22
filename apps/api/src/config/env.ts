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

/**
 * A copied `.env.example` carries `KEY=` lines with no value. An empty string
 * is not an absent variable to Zod, so `min(1)` fails and a default never
 * applies — which made the documented quick start refuse to boot. Blank values
 * are treated as unset.
 */
const withoutBlanks = z.preprocess((raw) => {
  if (typeof raw !== 'object' || raw === null) return raw;
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).filter(
      ([, value]) => !(typeof value === 'string' && value.trim() === ''),
    ),
  );
}, schema);

export type Env = z.infer<typeof schema>;

/** Exported so the quick-start path can be tested without spawning a server. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const parsed = withoutBlanks.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment:\n${issues}`);
  }
  return parsed.data;
}

export const env = parseEnv(process.env);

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
