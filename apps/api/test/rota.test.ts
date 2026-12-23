import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { createHarness, seedTeam, signUp, trpc, type Harness } from './harness.ts';

let h: Harness;
let leadCookie: string;
let engineerCookie: string;

type Generated = {
  result: {
    data: {
      monthId: string;
      assignments: number;
      fairness: {
        openSlots: number;
        spreadScore: number;
        perMember: { memberName: string; shifts: number; nightShifts: number }[];
      };
      holidayCoverage: { countryCode: string; source: string; note: string | null }[];
    };
  };
};

type StoredMonth = {
  result: {
    data: {
      month: { spreadScore: number; openSlots: number; generatedAt: string };
      shifts: {
        slotId: string;
        memberId: string | null;
        memberName: string | null;
        memberTimezone: string | null;
        startUtc: string;
        reason: { summary: string };
      }[];
    } | null;
  };
};

beforeAll(async () => {
  h = await createHarness();
  await seedTeam(h.database);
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
});

afterAll(async () => {
  await h.close();
});

async function generate(year: number, month: number) {
  const res = await trpc(h, 'rota.generate', {
    cookie: leadCookie,
    input: { year, month, referenceTimezone: 'UTC', shiftsPerDay: 1, maxConsecutiveDays: 2 },
  });
  expect(res.status).toBe(200);
  return ((await res.json()) as Generated).result.data;
}

describe('generating and storing a month', () => {
  test('a lead generates a full month with every slot covered', async () => {
    const data = await generate(2026, 3);
    expect(data.assignments).toBe(31);
    expect(data.fairness.openSlots).toBe(0);
    expect(data.fairness.perMember.length).toBeGreaterThanOrEqual(8);
  });

  test('the generated month is read back from the database', async () => {
    const res = await trpc(h, 'rota.month', {
      method: 'GET',
      cookie: engineerCookie,
      input: { year: 2026, month: 3 },
    });
    const stored = ((await res.json()) as StoredMonth).result.data;

    expect(stored).not.toBeNull();
    expect(stored!.shifts).toHaveLength(31);
    expect(stored!.month.generatedAt).toBeTruthy();

    // The join gives the clients what they need to show each member's own time.
    for (const s of stored!.shifts) {
      expect(s.reason.summary.length).toBeGreaterThan(10);
      if (s.memberId) {
        expect(s.memberName).toBeTruthy();
        expect(s.memberTimezone).toBeTruthy();
      }
    }
  });

  test('regenerating replaces the month instead of duplicating it', async () => {
    const first = await generate(2026, 3);
    const second = await generate(2026, 3);
    expect(second.monthId).toBe(first.monthId);

    const res = await trpc(h, 'rota.month', {
      method: 'GET',
      cookie: leadCookie,
      input: { year: 2026, month: 3 },
    });
    const stored = ((await res.json()) as StoredMonth).result.data;
    expect(stored!.shifts).toHaveLength(31);

    const slotIds = stored!.shifts.map((s) => s.slotId);
    expect(new Set(slotIds).size).toBe(31);
  });

  test('generation is deterministic through the whole stack', async () => {
    const a = await generate(2026, 5);
    const b = await generate(2026, 5);
    expect(b.fairness.spreadScore).toBe(a.fairness.spreadScore);
    expect(b.fairness.perMember).toEqual(a.fairness.perMember);
  });

  test('holiday coverage is reported honestly for uncovered countries', async () => {
    const data = await generate(2026, 4);
    const byCountry = new Map(data.holidayCoverage.map((c) => [c.countryCode, c]));

    // Nager.Date covers neither India nor these Gulf states.
    for (const code of ['IN', 'AE', 'SA']) {
      expect(byCountry.get(code)?.source).toBe('builtin');
      expect(byCountry.get(code)?.note).toContain('not covered by Nager.Date');
    }
    // It does cover these.
    expect(byCountry.get('DE')?.source).toBe('nager');
    expect(byCountry.get('US')?.source).toBe('nager');
  });

  test('an unseen month has not been generated', async () => {
    const res = await trpc(h, 'rota.month', {
      method: 'GET',
      cookie: leadCookie,
      input: { year: 2031, month: 7 },
    });
    expect(((await res.json()) as StoredMonth).result.data).toBeNull();
  });

  test('an engineer sees their own upcoming shifts only', async () => {
    await generate(2099, 1);
    const res = await trpc(h, 'rota.myUpcomingShifts', {
      method: 'GET',
      cookie: engineerCookie,
    });
    expect(res.status).toBe(200);

    const shifts = ((await res.json()) as { result: { data: { startUtc: string }[] } }).result.data;
    expect(shifts.length).toBeGreaterThan(0);
    for (const s of shifts) {
      expect(new Date(s.startUtc).getTime()).toBeGreaterThan(Date.now());
    }
  });

  test('a manual holiday entered by the lead changes the rota', async () => {
    const before = await generate(2026, 6);
    const indiansBefore = before.fairness.perMember.find((m) => m.memberName === 'Priya Nair');

    const added = await trpc(h, 'rota.addManualHoliday', {
      cookie: leadCookie,
      input: { countryCode: 'IN', date: '2026-06-15', name: 'Test regional holiday' },
    });
    expect(added.status).toBe(200);

    const res = await trpc(h, 'rota.month', {
      method: 'GET',
      cookie: leadCookie,
      input: { year: 2026, month: 6 },
    });
    const storedBefore = ((await res.json()) as StoredMonth).result.data;
    const slotOnDate = storedBefore!.shifts.find((s) => s.slotId.startsWith('2026-06-15'));

    await generate(2026, 6);

    const after = await trpc(h, 'rota.month', {
      method: 'GET',
      cookie: leadCookie,
      input: { year: 2026, month: 6 },
    });
    const storedAfter = ((await after.json()) as StoredMonth).result.data;
    const slotAfter = storedAfter!.shifts.find((s) => s.slotId.startsWith('2026-06-15'));

    // Whoever covers 15 June now, it must not be an Indian member on holiday.
    expect(slotAfter?.memberName).not.toBe('Priya Nair');
    expect(slotAfter?.memberName).not.toBe('Rohan Mehta');
    expect(indiansBefore).toBeDefined();
    expect(slotOnDate).toBeDefined();
  });

  test('a duplicate manual holiday is refused', async () => {
    const res = await trpc(h, 'rota.addManualHoliday', {
      cookie: leadCookie,
      input: { countryCode: 'IN', date: '2026-06-15', name: 'Same day again' },
    });
    expect(res.status).toBe(409);
  });

  test('an impossible calendar date like Feb 30 is refused', async () => {
    const res = await trpc(h, 'rota.addManualHoliday', {
      cookie: leadCookie,
      input: { countryCode: 'AE', date: '2027-02-30', name: 'Not a date' },
    });
    expect(res.status).toBe(400);
  });
});
