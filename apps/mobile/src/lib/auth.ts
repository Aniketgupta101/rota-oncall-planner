import { apiUrl } from './api';
import { clearToken, writeToken } from './session';

type SignInResponse = { token?: string; message?: string };

/**
 * Signs in against the same endpoint the web app uses and keeps the returned
 * session token. Better Auth's bearer plugin accepts it on later calls, so the
 * phone needs no cookie jar.
 */
export async function signIn(email: string, password: string): Promise<void> {
  const res = await fetch(`${apiUrl}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  const body = (await res.json().catch(() => ({}))) as SignInResponse;

  if (!res.ok) {
    throw new Error(body.message ?? 'That email and password did not match.');
  }
  if (!body.token) {
    throw new Error('Signed in, but the server returned no session token.');
  }

  await writeToken(body.token);
}

export async function signOut(): Promise<void> {
  await clearToken();
}
