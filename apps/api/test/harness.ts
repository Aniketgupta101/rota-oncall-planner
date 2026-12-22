import { createTestDatabase, member, migrate, type Database } from '@rota/db';
import { createAuth, type Auth } from '../src/modules/auth/auth.ts';
import { createServer } from '../src/server.ts';
import { seedMembers } from '@rota/db/seed-data';

export type Harness = {
  app: ReturnType<typeof createServer>;
  database: Database;
  auth: Auth;
  close: () => Promise<void>;
};

/** A complete stack on an isolated in-memory Postgres, per test file. */
export async function createHarness(): Promise<Harness> {
  const database = createTestDatabase();
  await migrate(database);

  const auth = createAuth(database, {
    secret: 'test-secret-value-not-used-in-production',
    baseURL: 'http://localhost:3001',
    trustedOrigins: ['http://localhost:3000'],
    crossSite: false,
  });

  const app = createServer({ database, auth });
  return { app, database, auth, close: () => database.close() };
}

export async function seedTeam(database: Database) {
  for (const person of seedMembers) {
    await database.db.insert(member).values({
      id: person.id,
      name: person.name,
      email: person.email,
      countryCode: person.countryCode,
      timezone: person.timezone,
      role: person.role,
      active: true,
    });
  }
}

/**
 * Signs a user up and returns the cookie header their browser would send, so
 * tests exercise the same session path a real client uses.
 */
export async function signUp(
  harness: Harness,
  input: { name: string; email: string; password: string },
): Promise<string> {
  const res = await harness.app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });

  if (!res.ok) throw new Error(`sign-up failed: ${res.status} ${await res.text()}`);

  const cookie = res.headers.get('set-cookie');
  if (!cookie) throw new Error('sign-up returned no session cookie');
  return cookie.split(';')[0] ?? '';
}

export async function trpc(
  harness: Harness,
  path: string,
  options: { input?: unknown; cookie?: string; method?: 'GET' | 'POST' } = {},
) {
  const method = options.method ?? 'POST';
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (options.cookie) headers.cookie = options.cookie;

  const url =
    method === 'GET'
      ? `/trpc/${path}?input=${encodeURIComponent(JSON.stringify(options.input ?? {}))}`
      : `/trpc/${path}`;

  return harness.app.request(url, {
    method,
    headers,
    body: method === 'POST' ? JSON.stringify(options.input ?? {}) : undefined,
  });
}
