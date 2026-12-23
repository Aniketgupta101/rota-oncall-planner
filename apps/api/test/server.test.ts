import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { createHarness, seedTeam, signUp, trpc, type Harness } from './harness.ts';

let h: Harness;
let leadCookie: string;
let engineerCookie: string;
let strangerCookie: string;

beforeAll(async () => {
  h = await createHarness();
  await seedTeam(h.database);

  // Emails match seeded members, so first sign-in links the account to them.
  leadCookie = await signUp(h, {
    name: 'Maya Fernandes',
    email: 'lead@rota.demo',
    password: 'RotaDemo!2026',
  });
  engineerCookie = await signUp(h, {
    name: 'Priya Nair',
    email: 'priya@rota.demo',
    password: 'RotaDemo!2026',
  });
  // Nobody added this address, so the account links to no member.
  strangerCookie = await signUp(h, {
    name: 'Nobody Here',
    email: 'stranger@example.com',
    password: 'RotaDemo!2026',
  });
});

afterAll(async () => {
  await h.close();
});

async function json<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

describe('health and routing', () => {
  test('GET / reports service status', async () => {
    const res = await h.app.request('/');
    expect(res.status).toBe(200);
    expect((await json<{ status: string }>(res)).status).toBe('ok');
  });

  test('GET /health reports ok', async () => {
    const res = await h.app.request('/health');
    expect(res.status).toBe(200);
    expect((await json<{ status: string }>(res)).status).toBe('ok');
  });

  test('an unknown route is a 404, not a crash', async () => {
    expect((await h.app.request('/nope')).status).toBe(404);
  });
});

describe('authentication', () => {
  test('an anonymous caller is nobody', async () => {
    const res = await trpc(h, 'me', { method: 'GET' });
    expect(res.status).toBe(200);
    expect((await json<{ result: { data: unknown } }>(res)).result.data).toBeNull();
  });

  test('a signed-in lead is recognised and linked to their member record', async () => {
    const res = await trpc(h, 'me', { method: 'GET', cookie: leadCookie });
    const me = (await json<{ result: { data: { role: string; memberId: string | null } } }>(res))
      .result.data;
    expect(me.role).toBe('lead');
    expect(me.memberId).not.toBeNull();
  });

  test('an engineer is recognised as an engineer', async () => {
    const res = await trpc(h, 'me', { method: 'GET', cookie: engineerCookie });
    const me = (await json<{ result: { data: { role: string } } }>(res)).result.data;
    expect(me.role).toBe('engineer');
  });

  test('an account with no matching member links to nothing', async () => {
    const res = await trpc(h, 'me', { method: 'GET', cookie: strangerCookie });
    const me = (await json<{ result: { data: { memberId: string | null } } }>(res)).result.data;
    expect(me.memberId).toBeNull();
  });

  test('a wrong password is rejected', async () => {
    const res = await h.app.request('/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'lead@rota.demo', password: 'wrong-password-entirely' }),
    });
    expect(res.ok).toBe(false);
  });

  test('a short password is refused at sign-up', async () => {
    const res = await h.app.request('/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Weak', email: 'weak@example.com', password: 'short' }),
    });
    expect(res.ok).toBe(false);
  });
});

describe('authorization', () => {
  test('listing members requires signing in', async () => {
    const res = await trpc(h, 'members.list', { method: 'GET' });
    expect(res.status).toBe(401);
  });

  test('an engineer cannot create a member', async () => {
    const res = await trpc(h, 'members.create', {
      cookie: engineerCookie,
      input: {
        name: 'Sneaky',
        email: 'sneaky@rota.demo',
        countryCode: 'IN',
        timezone: 'Asia/Kolkata',
      },
    });
    expect(res.status).toBe(403);
  });

  test('an engineer cannot generate the rota', async () => {
    const res = await trpc(h, 'rota.generate', {
      cookie: engineerCookie,
      input: { year: 2026, month: 3 },
    });
    expect(res.status).toBe(403);
  });

  test('an unlinked account cannot read "my shifts"', async () => {
    const res = await trpc(h, 'rota.myUpcomingShifts', {
      method: 'GET',
      cookie: strangerCookie,
    });
    expect(res.status).toBe(403);
  });

  test('a lead can list members', async () => {
    const res = await trpc(h, 'members.list', { method: 'GET', cookie: leadCookie });
    expect(res.status).toBe(200);
    const list = (await json<{ result: { data: unknown[] } }>(res)).result.data;
    expect(list.length).toBeGreaterThanOrEqual(8);
  });
});

describe('member management', () => {
  test('a lead can add a member', async () => {
    const res = await trpc(h, 'members.create', {
      cookie: leadCookie,
      input: {
        name: 'Aisha Rahman',
        email: 'aisha@rota.demo',
        countryCode: 'qa',
        timezone: 'Asia/Qatar',
      },
    });
    expect(res.status).toBe(200);
    const created = (await json<{ result: { data: { countryCode: string } } }>(res)).result.data;
    // Lowercase input is normalised, because the holiday lookup is keyed on it.
    expect(created.countryCode).toBe('QA');
  });

  test('a duplicate email is refused, whatever its case', async () => {
    const res = await trpc(h, 'members.create', {
      cookie: leadCookie,
      input: {
        name: 'Copy',
        email: 'AISHA@ROTA.DEMO',
        countryCode: 'QA',
        timezone: 'Asia/Qatar',
      },
    });
    expect(res.status).toBe(409);
  });

  test('an invalid timezone is refused', async () => {
    const res = await trpc(h, 'members.create', {
      cookie: leadCookie,
      input: {
        name: 'Bad Zone',
        email: 'badzone@rota.demo',
        countryCode: 'IN',
        timezone: 'Mars/Olympus_Mons',
      },
    });
    expect(res.status).toBe(400);
  });

  test('an invalid country code is refused', async () => {
    const res = await trpc(h, 'members.create', {
      cookie: leadCookie,
      input: {
        name: 'Bad Country',
        email: 'badcountry@rota.demo',
        countryCode: 'INDIA',
        timezone: 'Asia/Kolkata',
      },
    });
    expect(res.status).toBe(400);
  });
});
