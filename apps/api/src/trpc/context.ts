/**
 * Everything a procedure may read about the caller. The role is loaded from the
 * database during authentication, never taken from the request, so a client
 * cannot grant itself lead access by sending a field.
 */
export type AuthUser = {
  id: string;
  email: string;
  role: 'lead' | 'engineer';
  /** The team member this account is linked to, if any. */
  memberId: string | null;
};

export type Context = {
  user: AuthUser | null;
};

/** Context for a request that has not been authenticated yet. */
export function anonymousContext(): Context {
  return { user: null };
}
