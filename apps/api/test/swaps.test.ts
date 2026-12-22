import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { seedMembers, seedPassword } from '@rota/db/seed-data';
import { createHarness, seedTeam, signUp, trpc, type Harness } from './harness.ts';

/** A far-future month, so no shift has started and no request expires mid-test. */
const YEAR = 2099;
const MONTH = 3;

const generateInput = {
  year: YEAR,
  month: MONTH,
  referenceTimezone: 'UTC',
  shiftsPerDay: 1,
  maxConsecutiveDays: 2,
};

type Shift = { id: string; memberId: string | null; memberName: string | null };
type SwapRow = { id: string; status: string; direction: string };

let h: Harness;
let leadCookie: string;
const cookies = new Map<string, string>();

async function body<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

/** Signs in each demo engineer once, on demand, and reuses the session. */
async function cookieFor(memberId: string): Promise<string> {
  const existing = cookies.get(memberId);
  if (existing) return existing;

  const person = seedMembers.find((m) => m.id === memberId);
  if (!person) throw new Error(`no seed member with id ${memberId}`);

  const cookie = await signUp(h, {
    name: person.name,
    email: person.email,
    password: seedPassword,
  });
  cookies.set(memberId, cookie);
  return cookie;
}

async function storedShifts(): Promise<Shift[]> {
  const res = await trpc(h, 'rota.month', {
    method: 'GET',
    cookie: leadCookie,
    input: { year: YEAR, month: MONTH },
  });
  const data = await body<{ result: { data: { shifts: Shift[] } | null } }>(res);
  return data.result.data?.shifts ?? [];
}

async function regenerate() {
  const res = await trpc(h, 'rota.generate', { cookie: leadCookie, input: generateInput });
  expect(res.status).toBe(200);
}

/**
 * Finds a pair the engine actually permits, by asking the API, rather than
 * assuming who holds which shift. The assignment depends on the scoring
 * weights, and a test that hardcoded names would fail the next time a weight
 * is tuned without anything being broken.
 */
async function findAllowedPair(excludeShiftIds: ReadonlySet<string> = new Set()) {
  const shifts = (await storedShifts()).filter(
    (s) => s.memberId !== null && !excludeShiftIds.has(s.id),
  );

  for (const mine of shifts) {
    const cookie = await cookieFor(mine.memberId!);
    for (const theirs of shifts) {
      if (theirs.memberId === mine.memberId) continue;
      const res = await trpc(h, 'swaps.preview', {
        method: 'GET',
        cookie,
        input: { myShiftId: mine.id, theirShiftId: theirs.id },
      });
      if (res.status !== 200) continue;
      const impact = (await body<{ result: { data: { allowed: boolean } } }>(res)).result.data;
      if (impact.allowed) return { mine, theirs, cookie };
    }
  }
  throw new Error('no permitted swap exists in the generated month');
}

beforeAll(async () => {
  h = await createHarness();
  await seedTeam(h.database);
  leadCookie = await cookieFor('mem_seed_lead');
  await regenerate();
});

afterAll(async () => {
  await h.close();
});

describe('swap preview', () => {
  test('reports fairness before and after without changing anything', async () => {
    const before = await storedShifts();
    const { mine, theirs, cookie } = await findAllowedPair();

    const res = await trpc(h, 'swaps.preview', {
      method: 'GET',
      cookie,
      input: { myShiftId: mine.id, theirShiftId: theirs.id },
    });
    expect(res.status).toBe(200);

    const impact = (
      await body<{
        result: {
          data: {
            before: { spreadScore: number };
            after: { spreadScore: number };
            spreadChange: number;
            coverageChange: number;
          };
        };
      }>(res)
    ).result.data;

    expect(Number.isFinite(impact.before.spreadScore)).toBe(true);
    expect(Number.isFinite(impact.after.spreadScore)).toBe(true);
    // A one-for-one exchange can never leave a slot uncovered.
    expect(impact.coverageChange).toBe(0);

    const after = await storedShifts();
    expect(after.map((s) => s.memberId)).toEqual(before.map((s) => s.memberId));
  });

  test('refuses to preview a shift that is not mine', async () => {
    const { mine, theirs } = await findAllowedPair();
    const notTheOwner = await cookieFor(theirs.memberId!);

    const res = await trpc(h, 'swaps.preview', {
      method: 'GET',
      cookie: notTheOwner,
      input: { myShiftId: mine.id, theirShiftId: theirs.id },
    });
    expect(res.status).toBe(403);
  });
});

describe('requesting a swap', () => {
  test('nothing moves until the other engineer accepts', async () => {
    const before = await storedShifts();
    const { mine, theirs, cookie } = await findAllowedPair();

    const res = await trpc(h, 'swaps.request', {
      cookie,
      input: { myShiftId: mine.id, theirShiftId: theirs.id, message: 'Family event that weekend.' },
    });
    expect(res.status).toBe(200);
    const created = (await body<{ result: { data: { status: string } } }>(res)).result.data;
    expect(created.status).toBe('requested');

    const after = await storedShifts();
    expect(after.map((s) => s.memberId)).toEqual(before.map((s) => s.memberId));

    // The target sees it as incoming, the requester as outgoing.
    const target = await cookieFor(theirs.memberId!);
    const incoming = (
      await body<{ result: { data: SwapRow[] } }>(
        await trpc(h, 'swaps.mine', { method: 'GET', cookie: target }),
      )
    ).result.data;
    const outgoing = (
      await body<{ result: { data: SwapRow[] } }>(
        await trpc(h, 'swaps.mine', { method: 'GET', cookie }),
      )
    ).result.data;

    expect(incoming.some((r) => r.direction === 'incoming' && r.status === 'requested')).toBe(true);
    expect(outgoing.some((r) => r.direction === 'outgoing' && r.status === 'requested')).toBe(true);
  });

  test('a second open request on the same shift is refused', async () => {
    // Fresh shift rows, so the only open request on this pair is the one this
    // test makes. The partial unique index must stop the duplicate rather than
    // leaving two live claims on one shift.
    await regenerate();
    const { mine, theirs, cookie } = await findAllowedPair();
    const first = await trpc(h, 'swaps.request', {
      cookie,
      input: { myShiftId: mine.id, theirShiftId: theirs.id },
    });
    expect(first.status).toBe(200);

    const second = await trpc(h, 'swaps.request', {
      cookie,
      input: { myShiftId: mine.id, theirShiftId: theirs.id },
    });
    expect(second.status).toBe(409);
  });

  test('cannot request a swap against your own shift', async () => {
    const shifts = await storedShifts();
    const owner = shifts.find((s) => s.memberId !== null)!.memberId!;
    const own = shifts.filter((s) => s.memberId === owner);
    expect(own.length).toBeGreaterThan(1);

    const res = await trpc(h, 'swaps.request', {
      cookie: await cookieFor(owner),
      input: { myShiftId: own[0]!.id, theirShiftId: own[1]!.id },
    });
    expect(res.status).toBe(400);
  });
});

describe('responding to a swap', () => {
  test('the requester cannot accept their own request', async () => {
    await regenerate();
    const { mine, theirs, cookie } = await findAllowedPair();
    const made = await trpc(h, 'swaps.request', {
      cookie,
      input: { myShiftId: mine.id, theirShiftId: theirs.id },
    });
    expect(made.status).toBe(200);
    const swapId = (await body<{ result: { data: { id: string } } }>(made)).result.data.id;

    const res = await trpc(h, 'swaps.respond', { cookie, input: { swapId, accept: true } });
    expect(res.status).toBe(400);
  });

  test('accepting exchanges exactly those two assignments', async () => {
    await regenerate();
    const { mine, theirs, cookie } = await findAllowedPair();
    const made = await trpc(h, 'swaps.request', {
      cookie,
      input: { myShiftId: mine.id, theirShiftId: theirs.id },
    });
    expect(made.status).toBe(200);
    const swapId = (await body<{ result: { data: { id: string } } }>(made)).result.data.id;

    const before = await storedShifts();
    const res = await trpc(h, 'swaps.respond', {
      cookie: await cookieFor(theirs.memberId!),
      input: { swapId, accept: true },
    });
    expect(res.status).toBe(200);

    const after = await storedShifts();
    const byId = new Map(before.map((s) => [s.id, s.memberId]));
    const moved = after.filter((s) => byId.get(s.id) !== s.memberId);

    expect(moved.map((s) => s.id).sort()).toEqual([mine.id, theirs.id].sort());
    expect(after.find((s) => s.id === mine.id)?.memberId).toBe(theirs.memberId);
    expect(after.find((s) => s.id === theirs.id)?.memberId).toBe(mine.memberId);

    // Nobody else's load changed, so the month is still fully covered.
    expect(after.filter((s) => s.memberId === null)).toHaveLength(
      before.filter((s) => s.memberId === null).length,
    );
  });

  test('the same request cannot be accepted twice', async () => {
    const target = await cookieFor(
      (await storedShifts()).find((s) => s.memberId !== null)!.memberId!,
    );
    const rows = (
      await body<{ result: { data: SwapRow[] } }>(
        await trpc(h, 'swaps.mine', { method: 'GET', cookie: target }),
      )
    ).result.data;

    // Find the accepted one from whichever engineer holds it.
    let accepted: { id: string; cookie: string } | null = null;
    for (const person of seedMembers) {
      const cookie = await cookieFor(person.id);
      const mine = (
        await body<{ result: { data: SwapRow[] } }>(
          await trpc(h, 'swaps.mine', { method: 'GET', cookie }),
        )
      ).result.data;
      const hit = mine.find((r) => r.status === 'accepted' && r.direction === 'incoming');
      if (hit) {
        accepted = { id: hit.id, cookie };
        break;
      }
    }
    expect(rows.length).toBeGreaterThan(0);
    expect(accepted).not.toBeNull();

    const res = await trpc(h, 'swaps.respond', {
      cookie: accepted!.cookie,
      input: { swapId: accepted!.id, accept: true },
    });
    expect(res.status).toBe(400);
  });

  test('rejecting changes nothing', async () => {
    await regenerate();
    const { mine, theirs, cookie } = await findAllowedPair();
    const made = await trpc(h, 'swaps.request', {
      cookie,
      input: { myShiftId: mine.id, theirShiftId: theirs.id },
    });
    expect(made.status).toBe(200);
    const swapId = (await body<{ result: { data: { id: string } } }>(made)).result.data.id;

    const before = await storedShifts();
    const res = await trpc(h, 'swaps.respond', {
      cookie: await cookieFor(theirs.memberId!),
      input: { swapId, accept: false },
    });
    expect(res.status).toBe(200);

    const after = await storedShifts();
    expect(after.map((s) => s.memberId)).toEqual(before.map((s) => s.memberId));
  });

  test('cancelling is the requester\u2019s to do, not the target\u2019s', async () => {
    await regenerate();
    const { mine, theirs, cookie } = await findAllowedPair();
    const made = await trpc(h, 'swaps.request', {
      cookie,
      input: { myShiftId: mine.id, theirShiftId: theirs.id },
    });
    const swapId = (await body<{ result: { data: { id: string } } }>(made)).result.data.id;

    const byTarget = await trpc(h, 'swaps.cancel', {
      cookie: await cookieFor(theirs.memberId!),
      input: { swapId },
    });
    expect(byTarget.status).toBe(400);

    const byRequester = await trpc(h, 'swaps.cancel', { cookie, input: { swapId } });
    expect(byRequester.status).toBe(200);
  });

  test('a request goes stale when the rota is regenerated under it', async () => {
    await regenerate();
    const { mine, theirs, cookie } = await findAllowedPair();
    const made = await trpc(h, 'swaps.request', {
      cookie,
      input: { myShiftId: mine.id, theirShiftId: theirs.id },
    });
    expect(made.status).toBe(200);
    const swapId = (await body<{ result: { data: { id: string } } }>(made)).result.data.id;

    // Regenerating deletes and rebuilds every shift row for the month, so the
    // rows this request names are gone. Applying it would move a shift that no
    // longer exists.
    await regenerate();

    const res = await trpc(h, 'swaps.respond', {
      cookie: await cookieFor(theirs.memberId!),
      input: { swapId, accept: true },
    });
    expect(res.status).toBe(400);
  });
});
