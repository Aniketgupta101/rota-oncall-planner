import type { Holiday } from '@rota/engine';
import { fallbackFor, hasFallback, needsManualLunarDates } from './fallback.data.ts';
import { fetchPublicHolidays, fetchSupportedCountries } from './nager.client.ts';

export type HolidaySource = 'nager' | 'builtin' | 'manual' | 'none';

export type CountryCoverage = {
  countryCode: string;
  source: HolidaySource;
  /** Shown in the UI so a lead knows which dates to trust and which to top up. */
  note: string | null;
};

export type HolidayResult = {
  holidays: Holiday[];
  coverage: CountryCoverage[];
};

/** Rows the lead has entered by hand for a country and year. */
export type ManualHoliday = Holiday;

export type CachedHolidays = {
  holidays: Holiday[];
  /**
   * The source the cached rows came from. Carried through the cache because a
   * cache hit must not make built-in fallback data look like it came from the
   * API: that would silently drop the warning the lead needs.
   */
  source: HolidaySource;
};

export type HolidayStore = {
  read(countryCode: string, year: number): Promise<CachedHolidays | null>;
  write(
    countryCode: string,
    year: number,
    holidays: Holiday[],
    source: HolidaySource,
  ): Promise<void>;
};

/**
 * Resolves holidays for every country a team covers, preferring Nager.Date,
 * falling back to the built-in fixed-date list, and always reporting which
 * source was used so the UI can flag a country the lead needs to top up.
 */
export async function resolveHolidays(
  countryCodes: readonly string[],
  year: number,
  options: { store?: HolidayStore; manual?: readonly ManualHoliday[]; signal?: AbortSignal } = {},
): Promise<HolidayResult> {
  const codes = [...new Set(countryCodes.map((c) => c.toUpperCase()))].sort();
  const manualByCountry = groupManual(options.manual ?? []);

  let supported: Set<string>;
  try {
    supported = await fetchSupportedCountries(options.signal);
  } catch {
    // If the lookup itself fails, assume nothing is supported and fall back.
    supported = new Set<string>();
  }

  const holidays: Holiday[] = [];
  const coverage: CountryCoverage[] = [];

  for (const code of codes) {
    const manual = manualByCountry.get(code) ?? [];
    const cached = await options.store?.read(code, year);

    if (cached) {
      holidays.push(...cached.holidays, ...manual);
      coverage.push(describe(code, cached.source, manual.length));
      continue;
    }

    const resolved = await resolveOne(code, year, supported, options);
    holidays.push(...resolved.holidays, ...manual);
    coverage.push(describe(code, resolved.source, manual.length));
    await options.store?.write(code, year, resolved.holidays, resolved.source);
  }

  return { holidays: dedupe(holidays), coverage };
}

async function resolveOne(
  code: string,
  year: number,
  supported: ReadonlySet<string>,
  options: { signal?: AbortSignal },
): Promise<{ holidays: Holiday[]; source: HolidaySource }> {
  if (supported.has(code)) {
    try {
      const fetched = await fetchPublicHolidays(code, year, options.signal);
      if (fetched.length > 0) return { holidays: fetched, source: 'nager' };
    } catch {
      // Fall through to the built-in list rather than failing generation.
    }
  }

  if (hasFallback(code)) return { holidays: fallbackFor(code, year), source: 'builtin' };
  return { holidays: [], source: 'none' };
}

function describe(code: string, source: HolidaySource, manualCount: number): CountryCoverage {
  if (manualCount > 0 && source !== 'nager') {
    return {
      countryCode: code,
      source: 'manual',
      note: `using the built-in list plus ${manualCount} date${manualCount === 1 ? '' : 's'} added by hand.`,
    };
  }
  switch (source) {
    case 'nager':
      return { countryCode: code, source, note: null };
    case 'builtin':
      return {
        countryCode: code,
        source,
        /*
         * Written without a subject, because a client may list several
         * countries that share a note rather than repeating it under each.
         */
        note: needsManualLunarDates.includes(code as (typeof needsManualLunarDates)[number])
          ? 'not covered by Nager.Date. Fixed national holidays are built in; lunar holidays such as Eid must be added by hand.'
          : 'not covered by Nager.Date, using the built-in fixed-date list.',
      };
    default:
      return {
        countryCode: code,
        source: 'none',
        note: 'has no holiday data at all. Members there are treated as available every day.',
      };
  }
}

function groupManual(manual: readonly ManualHoliday[]): Map<string, Holiday[]> {
  const map = new Map<string, Holiday[]>();
  for (const h of manual) {
    const code = h.countryCode.toUpperCase();
    const list = map.get(code) ?? [];
    list.push({ ...h, countryCode: code });
    map.set(code, list);
  }
  return map;
}

function dedupe(holidays: readonly Holiday[]): Holiday[] {
  const seen = new Map<string, Holiday>();
  for (const h of holidays) seen.set(`${h.countryCode}:${h.date}`, h);
  return [...seen.values()].sort(
    (a, b) => a.countryCode.localeCompare(b.countryCode) || a.date.localeCompare(b.date),
  );
}

export { needsManualLunarDates };
