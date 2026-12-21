import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { migrate as migratePostgres } from 'drizzle-orm/postgres-js/migrator';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Database } from './client.ts';

const migrationsFolder = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

/** Both drivers read the same generated SQL, so local and production cannot drift. */
export async function migrate(database: Database): Promise<void> {
  if (database.kind === 'postgres') {
    await migratePostgres(database.db, { migrationsFolder });
    return;
  }
  await migratePglite(database.db, { migrationsFolder });
}
