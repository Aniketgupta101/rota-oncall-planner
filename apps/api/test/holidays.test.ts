import { afterEach, describe, expect, test } from 'bun:test';
import {
  resolveHolidays,
  type CachedHolidays,
  type HolidaySource,
} from '../src/modules/holidays/holiday.service.ts';
import type { Holiday } from '@rota/engine';
import { fallbackFor, hasFallback } from '../src/modules/holidays/fallback.data.ts';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

function mockNager(options: {
  supported: string[];
  holidays?: Record<string, unknown[]>;
  fail?: boolean;
}) {
  globalThis.fetch = (async (input: Parameters<typeof fetch>[0]) => {
    const url = String(input);
    if (options.fail) throw new Error('network down');
    if (url.includes('AvailableCountries')) {
      return Response.json(options.supported.map((c) => ({ countryCode: c, name: c })));
    }
    const match = /PublicHolidays\/\d+\/(\w+)/.exec(url);
    const code = match?.[1] ?? '';
    return Response.json(options.holidays?.[code] ?? []);
  }) as typeof fetch;
}

const germanHoliday = {
  date: '2026-01-01',
  localName: 'Neujahr',
  name: "New Year's Day",
  countryCode: 'DE',
  global: true,
  counties: null,
  types: ['Public'],
};

const bavarianOnly = {
  ...germanHoliday,
  date: '2026-01-06',
  name: 'Epiphany',
  global: false,
  counties: ['DE-BY'],
};

describe('resolveHolidays', () => {
  test('uses Nager when the country is supported', async () => {
    mockNager({ supported: ['DE'], holidays: { DE: [germanHoliday] } });
    const { holidays, coverage } = await resolveHolidays(['DE'], 2026);
    expect(holidays).toHaveLength(1);
    expect(coverage[0]?.source).toBe('nager');
    expect(coverage[0]?.note).toBeNull();
  });

  test('drops regional holidays so a Berlin engineer is not blocked by a Bavarian one', async () => {
    mockNager({ supported: ['DE'], holidays: { DE: [germanHoliday, bavarianOnly] } });
    const { holidays } = await resolveHolidays(['DE'], 2026);
    expect(holidays.map((h) => h.date)).toEqual(['2026-01-01']);
  });

  test('falls back to the built-in list for countries Nager does not cover', async () => {
    mockNager({ supported: ['DE', 'US'] });
    const { holidays, coverage } = await resolveHolidays(['IN'], 2026);
    expect(coverage[0]?.source).toBe('builtin');
    expect(coverage[0]?.note).toContain('not covered by Nager.Date');
    expect(holidays.some((h) => h.date === '2026-01-26')).toBe(true);
  });

  test('falls back when the network fails instead of failing generation', async () => {
    mockNager({ supported: [], fail: true });
    const { coverage } = await resolveHolidays(['IN'], 2026);
    expect(coverage[0]?.source).toBe('builtin');
  });

  test('reports a country with no data at all rather than pretending it is covered', async () => {
    mockNager({ supported: [] });
    const { holidays, coverage } = await resolveHolidays(['JP'], 2026);
    expect(holidays).toHaveLength(0);
    expect(coverage[0]?.source).toBe('none');
    expect(coverage[0]?.note).toContain('available every day');
  });

  test("merges the lead's manual dates on top of the built-in list", async () => {
    mockNager({ supported: [] });
    const { holidays, coverage } = await resolveHolidays(['AE'], 2026, {
      manual: [{ countryCode: 'AE', date: '2026-03-20', name: 'Eid al-Fitr' }],
    });
    expect(holidays.some((h) => h.date === '2026-03-20')).toBe(true);
    expect(holidays.some((h) => h.date === '2026-12-02')).toBe(true);
    expect(coverage[0]?.source).toBe('manual');
  });

  test('deduplicates a date present in both sources', async () => {
    mockNager({ supported: [] });
    const { holidays } = await resolveHolidays(['IN'], 2026, {
      manual: [{ countryCode: 'IN', date: '2026-01-26', name: 'Republic Day' }],
    });
    expect(holidays.filter((h) => h.date === '2026-01-26')).toHaveLength(1);
  });

  test('reads from the cache instead of calling out twice', async () => {
    let calls = 0;
    globalThis.fetch = (async (input: Parameters<typeof fetch>[0]) => {
      calls += 1;
      if (String(input).includes('AvailableCountries'))
        return Response.json([{ countryCode: 'DE', name: 'DE' }]);
      return Response.json([germanHoliday]);
    }) as typeof fetch;

    const cache = new Map<string, CachedHolidays>();
    const store = {
      read: async (c: string, y: number) => cache.get(`${c}:${y}`) ?? null,
      write: async (c: string, y: number, h: Holiday[], source: HolidaySource) => {
        cache.set(`${c}:${y}`, { holidays: h, source });
      },
    };

    await resolveHolidays(['DE'], 2026, { store });
    const afterFirst = calls;
    await resolveHolidays(['DE'], 2026, { store });
    // Only the AvailableCountries lookup repeats; the holiday list is cached.
    expect(calls - afterFirst).toBeLessThan(afterFirst);
  });
});

describe('the cache must not disguise where data came from', () => {
  test('a cached fallback still reports itself as builtin, not nager', async () => {
    mockNager({ supported: [] });

    const cache = new Map<string, CachedHolidays>();
    const store = {
      read: async (c: string, y: number) => cache.get(`${c}:${y}`) ?? null,
      write: async (c: string, y: number, h: Holiday[], source: HolidaySource) => {
        cache.set(`${c}:${y}`, { holidays: h, source });
      },
    };

    const first = await resolveHolidays(['IN'], 2026, { store });
    expect(first.coverage[0]?.source).toBe('builtin');

    // Second call is served from the cache. Reporting 'nager' here would drop
    // the warning that India's dates are a fallback, which is the whole point.
    const second = await resolveHolidays(['IN'], 2026, { store });
    expect(second.coverage[0]?.source).toBe('builtin');
    expect(second.coverage[0]?.note).toContain('not covered by Nager.Date');
    expect(second.holidays).toEqual(first.holidays);
  });
});

describe('fallback list', () => {
  test.each(['IN', 'AE', 'SA', 'QA', 'KW', 'OM'])('covers %s, which Nager does not', (code) => {
    expect(hasFallback(code)).toBe(true);
    expect(fallbackFor(code, 2026).length).toBeGreaterThan(0);
  });

  test('every fallback date is a real ISO date in the requested year', () => {
    for (const code of ['IN', 'AE', 'SA', 'QA', 'KW', 'OM']) {
      for (const h of fallbackFor(code, 2026)) {
        expect(h.date).toMatch(/^2026-\d{2}-\d{2}$/);
        expect(Number.isNaN(Date.parse(h.date))).toBe(false);
      }
    }
  });
});
