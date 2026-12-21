/**
 * Nager.Date covers 204 countries but not India or most of the Gulf — checked
 * against its /AvailableCountries endpoint on 2026-12-21, which omits IN, AE,
 * SA, QA, KW and OM while including BH. Those are exactly the regions the brief
 * names, so a fallback is required rather than optional.
 *
 * This list holds only **fixed-date national** holidays, which can be stated
 * with confidence. Islamic holidays (the two Eids, Ramadan dates, Islamic New
 * Year) follow the lunar calendar and are confirmed by local moon sighting
 * weeks beforehand, so they are deliberately absent: guessing them would put
 * wrong days into a tool whose whole purpose is to be trusted about dates.
 *
 * The gap is surfaced instead of hidden. `coverage()` reports it, and the lead
 * adds the missing dates for the month as manual holidays in the web app.
 */

export type FallbackHoliday = { month: number; day: number; name: string };

const fixedNationalHolidays: Record<string, readonly FallbackHoliday[]> = {
  IN: [
    { month: 1, day: 26, name: 'Republic Day' },
    { month: 8, day: 15, name: 'Independence Day' },
    { month: 10, day: 2, name: 'Gandhi Jayanti' },
  ],
  AE: [
    { month: 1, day: 1, name: "New Year's Day" },
    { month: 12, day: 1, name: 'Commemoration Day' },
    { month: 12, day: 2, name: 'National Day' },
    { month: 12, day: 3, name: 'National Day holiday' },
  ],
  SA: [
    { month: 2, day: 22, name: 'Foundation Day' },
    { month: 9, day: 23, name: 'Saudi National Day' },
  ],
  QA: [
    { month: 2, day: 11, name: 'National Sports Day' },
    { month: 12, day: 18, name: 'Qatar National Day' },
  ],
  KW: [
    { month: 1, day: 1, name: "New Year's Day" },
    { month: 2, day: 25, name: 'National Day' },
    { month: 2, day: 26, name: 'Liberation Day' },
  ],
  OM: [
    { month: 1, day: 1, name: "New Year's Day" },
    { month: 11, day: 18, name: 'National Day' },
    { month: 11, day: 19, name: 'National Day holiday' },
  ],
};

export function hasFallback(countryCode: string): boolean {
  return countryCode.toUpperCase() in fixedNationalHolidays;
}

export function fallbackFor(countryCode: string, year: number) {
  const entries = fixedNationalHolidays[countryCode.toUpperCase()] ?? [];
  return entries.map((h) => ({
    countryCode: countryCode.toUpperCase(),
    date: `${year}-${String(h.month).padStart(2, '0')}-${String(h.day).padStart(2, '0')}`,
    name: h.name,
  }));
}

/** Countries whose lunar holidays the lead must enter by hand. */
export const needsManualLunarDates = ['AE', 'SA', 'QA', 'KW', 'OM', 'BH', 'IN'] as const;
