import { afterEach, describe, expect, test } from 'bun:test';
import { member } from '@rota/db';
import { createHarness, seedTeam, signUp, trpc, type Harness } from './harness.ts';

/**
 * A fresh database has nobody on the team, and only a lead may add members.
 * Without a way to start, the very first person to sign up would land in an
 * app they could never use. These tests pin that path down, and pin down that
 * it closes the moment a team exists.
 */

let open: Harness[] = [];

async function freshStack(): Promise<Harness> {
  const h = await createHarness();
  open.push(h);
  return h;
}

afterEach(async () => {
  for (const h of open) await h.close();
  open = [];
});

const setup = { name: 'Aarav Sharma', countryCode: 'IN', timezone: 'Asia/Kolkata' };

async function json<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

describe('starting a team on an empty database', () => {
  test('reports the team as empty before anyone has started it', async () => {
    const h = await freshStack();
    const cookie = await signUp(h, {
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'StartTheTeam!26',
    });

    const res = await trpc(h, 'members.teamEmpty', { cookie, method: 'GET' });
    expect(res.status).toBe(200);
    expect((await json<{ result: { data: boolean } }>(res)).result.data).toBe(true);
  });

  test('the first person becomes the lead, linked to their account', async () => {
    const h = await freshStack();
    const cookie = await signUp(h, {
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'StartTheTeam!26',
    });

    const res = await trpc(h, 'members.bootstrap', { cookie, input: setup });
    expect(res.status).toBe(200);

    const me = await json<{ result: { data: { role: string; memberId: string | null } } }>(
      await trpc(h, 'me', { cookie, method: 'GET' }),
    );
    expect(me.result.data.role).toBe('lead');
    expect(me.result.data.memberId).not.toBeNull();

    // The email is the caller's own, never taken from the request body.
    const rows = await h.database.db.select().from(member);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.email).toBe('aarav@example.com');
    expect(rows[0]?.role).toBe('lead');
  });

  test('that lead can then do lead-only work straight away', async () => {
    const h = await freshStack();
    const cookie = await signUp(h, {
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'StartTheTeam!26',
    });
    await trpc(h, 'members.bootstrap', { cookie, input: setup });

    const added = await trpc(h, 'members.create', {
      cookie,
      input: {
        name: 'Lena Fischer',
        email: 'lena@example.com',
        countryCode: 'DE',
        timezone: 'Europe/Berlin',
        role: 'engineer',
      },
    });
    expect(added.status).toBe(200);
  });

  test('refuses once anyone is on the team, so nobody can promote themselves', async () => {
    const h = await freshStack();
    await seedTeam(h.database);

    const cookie = await signUp(h, {
      name: 'Nobody Here',
      email: 'stranger@example.com',
      password: 'StartTheTeam!26',
    });

    const empty = await trpc(h, 'members.teamEmpty', { cookie, method: 'GET' });
    expect((await json<{ result: { data: boolean } }>(empty)).result.data).toBe(false);

    const res = await trpc(h, 'members.bootstrap', { cookie, input: setup });
    expect(res.status).toBe(409);

    const me = await json<{ result: { data: { role: string } } }>(
      await trpc(h, 'me', { cookie, method: 'GET' }),
    );
    expect(me.result.data.role).toBe('engineer');
  });

  test('a second call by the same person is refused', async () => {
    const h = await freshStack();
    const cookie = await signUp(h, {
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'StartTheTeam!26',
    });

    expect((await trpc(h, 'members.bootstrap', { cookie, input: setup })).status).toBe(200);
    expect((await trpc(h, 'members.bootstrap', { cookie, input: setup })).status).toBe(409);
    expect(await h.database.db.select().from(member)).toHaveLength(1);
  });

  test('signed out, neither reading nor starting is allowed', async () => {
    const h = await freshStack();
    expect((await trpc(h, 'members.teamEmpty', { method: 'GET' })).status).toBe(401);
    expect((await trpc(h, 'members.bootstrap', { input: setup })).status).toBe(401);
  });

  test('rejects a timezone that is not a real IANA zone', async () => {
    const h = await freshStack();
    const cookie = await signUp(h, {
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'StartTheTeam!26',
    });

    const res = await trpc(h, 'members.bootstrap', {
      cookie,
      input: { ...setup, timezone: 'Mars/Olympus_Mons' },
    });
    expect(res.status).toBe(400);
    expect(await h.database.db.select().from(member)).toHaveLength(0);
  });
});
