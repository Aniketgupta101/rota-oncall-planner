import { eq, sql } from 'drizzle-orm';
import { member, type Database } from '@rota/db';
import type { Auth } from '../modules/auth/auth.ts';

/**
 * Everything a procedure may know about the caller.
 *
 * The role is read from the `member` table on every request, never taken from
 * the token or the request body, so revoking someone's lead access takes
 * effect immediately and a client cannot promote itself.
 */
export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: 'lead' | 'engineer';
  /** The team member this account is linked to, if the lead has added them. */
  memberId: string | null;
};

export type Context = {
  db: Database['db'];
  database: Database;
  auth: Auth;
  user: AuthUser | null;
};

export type ContextDeps = {
  database: Database;
  auth: Auth;
};

export function createContextFactory({ database, auth }: ContextDeps) {
  return async function createContext(headers: Headers): Promise<Context> {
    const base = { db: database.db, database, auth };

    const session = await auth.api.getSession({ headers }).catch(() => null);
    if (!session?.user) return { ...base, user: null };

    const linked = await linkMember(database, session.user.id, session.user.email);

    return {
      ...base,
      user: {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        role: linked?.role ?? 'engineer',
        memberId: linked?.id ?? null,
      },
    };
  };
}

/**
 * Finds the member record for a signed-in account, claiming it on first
 * sign-in. This is how an invite becomes an account: the lead adds someone by
 * email, and the matching member row is linked the first time they sign in.
 */
async function linkMember(database: Database, userId: string, email: string) {
  const { db } = database;

  const [alreadyLinked] = await db
    .select({ id: member.id, role: member.role })
    .from(member)
    .where(eq(member.userId, userId))
    .limit(1);
  if (alreadyLinked) return alreadyLinked;

  const [byEmail] = await db
    .select({ id: member.id, role: member.role, userId: member.userId })
    .from(member)
    .where(sql`lower(${member.email}) = lower(${email})`)
    .limit(1);

  // Only claim a member that nobody else holds, so a second account with the
  // same address cannot take over an existing engineer's shifts.
  if (!byEmail || byEmail.userId) return byEmail ?? null;

  await db.update(member).set({ userId }).where(eq(member.id, byEmail.id));
  return { id: byEmail.id, role: byEmail.role };
}
