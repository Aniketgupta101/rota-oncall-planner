import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { seedMembers, seedPassword } from '@rota/db/seed-data';
import { createHarness, seedTeam, type Harness } from './harness.ts';

/**
 * The mobile app cannot rely on a cookie jar, so it stores the session token in
 * the device keystore and sends it as a bearer token. These tests cover that
 * path specifically, because the web tests all authenticate with a cookie and
 * would keep passing if bearer support broke.
 */
let h: Harness;

beforeAll(async () => {
  h = await createHarness();
  await seedTeam(h.database);
});

afterAll(async () => {
  await h.close();
});

async function signInForToken(email: string): Promise<string> {
  const res = await h.app.request('/api/auth/sign-in/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: seedPassword }),
  });
  expect(res.status).toBe(200);
  const body = (await res.json()) as { token?: string };
  if (!body.token) throw new Error('sign-in returned no token for the mobile client');
  return body.token;
}

async function signUp(name: string, email: string) {
  const res = await h.app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name, email, password: seedPassword }),
  });
  expect(res.status).toBe(200);
}

function callWithToken(path: string, token: string | null, input?: unknown) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const query = input === undefined ? '' : `?input=${encodeURIComponent(JSON.stringify(input))}`;
  return h.app.request(`/trpc/${path}${query}`, { method: 'GET', headers });
}

describe('bearer token sign-in, the mobile path', () => {
  test('a token identifies the member and carries their role', async () => {
    const lead = seedMembers.find((m) => m.role === 'lead')!;
    await signUp(lead.name, lead.email);
    const token = await signInForToken(lead.email);

    const res = await callWithToken('me', token);
    expect(res.status).toBe(200);

    const me = (await res.json()) as {
      result: { data: { email: string; role: string; memberId: string | null } };
    };
    expect(me.result.data.email).toBe(lead.email);
    expect(me.result.data.role).toBe('lead');
    expect(me.result.data.memberId).toBe(lead.id);
  });

  test('no token is anonymous, and a forged one is rejected', async () => {
    const anonymous = await callWithToken('me', null);
    expect(((await anonymous.json()) as { result: { data: unknown } }).result.data).toBeNull();

    const forged = await callWithToken('me', 'not-a-real-session-token');
    expect(((await forged.json()) as { result: { data: unknown } }).result.data).toBeNull();
  });

  test('a member-only procedure works over bearer', async () => {
    const engineer = seedMembers.find((m) => m.role === 'engineer')!;
    await signUp(engineer.name, engineer.email);
    const token = await signInForToken(engineer.email);

    const res = await callWithToken('rota.myUpcomingShifts', token);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { result: { data: unknown[] } };
    expect(Array.isArray(body.result.data)).toBe(true);
  });

  test('a lead-only procedure still refuses an engineer holding a valid token', async () => {
    const engineer = seedMembers.find((m) => m.role === 'engineer')!;
    const token = await signInForToken(engineer.email);

    const res = await h.app.request('/trpc/rota.generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ year: 2027, month: 4 }),
    });
    expect(res.status).toBe(403);
  });
});
