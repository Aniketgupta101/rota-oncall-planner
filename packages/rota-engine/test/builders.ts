import type { CoverageConfig, Holiday, Member } from '../src/domain/types.ts';

export function member(id: string, over: Partial<Member> = {}): Member {
  return {
    id,
    name: `Member ${id}`,
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    active: true,
    ...over,
  };
}

export function config(over: Partial<CoverageConfig> = {}): CoverageConfig {
  return {
    year: 2026,
    month: 3,
    referenceTimezone: 'UTC',
    shiftsPerDay: 1,
    maxConsecutiveDays: 2,
    ...over,
  };
}

export function holiday(countryCode: string, date: string, name = 'Holiday'): Holiday {
  return { countryCode, date, name };
}

/** A five-person team spanning the four regions named in the brief. */
export const team: Member[] = [
  member('m1', { name: 'Priya Nair', countryCode: 'IN', timezone: 'Asia/Kolkata' }),
  member('m2', { name: 'Omar Haddad', countryCode: 'AE', timezone: 'Asia/Dubai' }),
  member('m3', { name: 'Yusuf Al-Qahtani', countryCode: 'SA', timezone: 'Asia/Riyadh' }),
  member('m4', { name: 'Lena Fischer', countryCode: 'DE', timezone: 'Europe/Berlin' }),
  member('m5', { name: 'Dana Whitfield', countryCode: 'US', timezone: 'America/New_York' }),
];
