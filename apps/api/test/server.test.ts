import { describe, expect, test } from 'bun:test';
import { createServer } from '../src/server.ts';

const app = createServer();

const team = [
  { id: 'm1', name: 'Priya Nair', countryCode: 'IN', timezone: 'Asia/Kolkata', active: true },
  { id: 'm2', name: 'Omar Haddad', countryCode: 'AE', timezone: 'Asia/Dubai', active: true },
  { id: 'm3', name: 'Yusuf Al-Qahtani', countryCode: 'SA', timezone: 'Asia/Riyadh', active: true },
  { id: 'm4', name: 'Lena Fischer', countryCode: 'DE', timezone: 'Europe/Berlin', active: true },
  {
    id: 'm5',
    name: 'Dana Whitfield',
    countryCode: 'US',
    timezone: 'America/New_York',
    active: true,
  },
];

const config = {
  year: 2026,
  month: 3,
  referenceTimezone: 'UTC',
  shiftsPerDay: 1,
  maxConsecutiveDays: 2,
};

function post(path: string, body: unknown) {
  return app.request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('HTTP surface', () => {
  test('GET /health reports ok', async () => {
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; time: string };
    expect(body.status).toBe('ok');
    expect(Number.isNaN(Date.parse(body.time))).toBe(false);
  });

  test('an unknown route is a 404, not a crash', async () => {
    expect((await app.request('/nope')).status).toBe(404);
  });

  test('rota.generate returns a full month with reasons', async () => {
    const res = await post('/trpc/rota.generate', { config, members: team, manualHolidays: [] });
    expect(res.status).toBe(200);

    const body = (await res.json()) as {
      result: {
        data: {
          rota: {
            assignments: { memberId: string | null; reason: { summary: string } }[];
            fairness: { openSlots: number; spreadScore: number };
          };
          holidayCoverage: { countryCode: string; source: string }[];
        };
      };
    };

    const { rota, holidayCoverage } = body.result.data;
    expect(rota.assignments).toHaveLength(31);
    expect(rota.assignments.every((a) => a.reason.summary.length > 10)).toBe(true);
    expect(rota.fairness.openSlots).toBe(0);
    expect(holidayCoverage.length).toBeGreaterThan(0);
  });

  test('rejects a malformed month instead of generating nonsense', async () => {
    const res = await post('/trpc/rota.generate', {
      config: { ...config, month: 13 },
      members: team,
    });
    expect(res.status).toBe(400);
  });

  test('rejects an empty team', async () => {
    const res = await post('/trpc/rota.generate', { config, members: [] });
    expect(res.status).toBe(400);
  });

  test('rejects a country code that is not two letters', async () => {
    const res = await post('/trpc/rota.generate', {
      config,
      members: [{ ...team[0], countryCode: 'INDIA' }],
    });
    expect(res.status).toBe(400);
  });

  test('a swap preview reports fairness before and after', async () => {
    const generated = await post('/trpc/rota.generate', { config, members: team });
    const data = (await generated.json()) as {
      result: { data: { rota: { assignments: { slotId: string; memberId: string }[] } } };
    };
    const assignments = data.result.data.rota.assignments;
    const first = assignments[0]!;
    const other = assignments.find((a) => a.memberId !== first.memberId)!;

    const res = await post('/trpc/rota.previewSwap', {
      config,
      members: team,
      slotAId: first.slotId,
      slotBId: other.slotId,
    });
    expect(res.status).toBe(200);

    const impact = (await res.json()) as {
      result: {
        data: { before: { spreadScore: number }; after: { spreadScore: number }; allowed: boolean };
      };
    };
    expect(typeof impact.result.data.before.spreadScore).toBe('number');
    expect(typeof impact.result.data.after.spreadScore).toBe('number');
    expect(typeof impact.result.data.allowed).toBe('boolean');
  });
});
