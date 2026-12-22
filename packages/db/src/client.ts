import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { drizzle as drizzlePostgres } from 'drizzle-orm/postgres-js';
import { PGlite } from '@electric-sql/pglite';
import postgres from 'postgres';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as schema from './schema.ts';

export type PgliteDatabase = ReturnType<typeof drizzlePglite<typeof schema>>;
export type PostgresDatabase = ReturnType<typeof drizzlePostgres<typeof schema>>;

/**
 * The driver is carried explicitly rather than detected from the client.
 * Sniffing for a `query` method looks like it works — PGlite has one too — and
 * then silently routes to the wrong migrator.
 */
export type Database = {
  /** Releases the connection or the PGlite data-directory lock. */
  close: () => Promise<void>;
} & ({ kind: 'pglite'; db: PgliteDatabase } | { kind: 'postgres'; db: PostgresDatabase });

/**
 * One schema, two drivers.
 *
 * Production points `DATABASE_URL` at Neon. Local development and tests use
 * PGlite, which is Postgres compiled to WebAssembly: the same SQL dialect and
 * the same migrations, with no server to install and no Docker daemon running.
 * Backed by a file, so data survives an API restart as the brief requires.
 */
export function createDatabase(url: string | undefined): Database {
  if (url && url.trim().length > 0) {
    const sql = postgres(url, { max: 5, prepare: false });
    return {
      kind: 'postgres',
      db: drizzlePostgres(sql, { schema }),
      close: () => sql.end(),
    };
  }

  // A file-backed PGlite holds a lock on its data directory. Without an
  // explicit close the next process blocks on startup instead of failing,
  // which looks like a hang rather than a lock.
  const client = new PGlite(localDataDir());
  return {
    kind: 'pglite',
    db: drizzlePglite(client, { schema }),
    close: () => client.close(),
  };
}

/** An isolated in-memory database per test. */
export function createTestDatabase(): Database {
  const client = new PGlite();
  return { kind: 'pglite', db: drizzlePglite(client, { schema }), close: () => client.close() };
}

function localDataDir(): string {
  const fromEnv = process.env.PGLITE_PATH;

  // Anchored to the monorepo root, not the process's working directory.
  // `bun run db:seed` runs in packages/db and the API runs in apps/api, so a
  // cwd-relative path hands them two different databases: the seeded team is
  // there on the command line and missing in the running app.
  // Standard ESM rather than Bun's `import.meta.dir`: this package's types are
  // also read by the mobile app, which does not run on Bun.
  const here = dirname(fileURLToPath(import.meta.url));
  const repoRoot = resolve(here, '../../..');
  const dir = fromEnv ? resolve(fromEnv) : resolve(repoRoot, '.data/rota');

  // PGlite's node filesystem creates only the leaf directory, so the parent
  // has to exist before it is handed the path.
  mkdirSync(dirname(dir), { recursive: true });
  return dir;
}

export { schema };
