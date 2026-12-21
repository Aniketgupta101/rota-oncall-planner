import { DateTime } from 'luxon';
import type { Holiday, Member } from './types.ts';

/**
 * Weekend days per country as Luxon weekday numbers (1 = Monday, 7 = Sunday).
 * The Gulf is not uniform: Saudi Arabia, Qatar, Kuwait, Bahrain and Oman rest
 * Friday-Saturday, while the UAE moved to Saturday-Sunday in January 2022.
 */
const weekendByCountry: Record<string, readonly number[]> = {
  SA: [5, 6],
  QA: [5, 6],
  KW: [5, 6],
  BH: [5, 6],
  OM: [5, 6],
  YE: [5, 6],
  IL: [5, 6],
  AE: [6, 7],
};

const defaultWeekend = [6, 7] as const;

export function weekendDaysFor(countryCode: string): readonly number[] {
  return weekendByCountry[countryCode.toUpperCase()] ?? defaultWeekend;
}

export function localStart(startUtc: string, timezone: string): DateTime {
  return DateTime.fromISO(startUtc, { zone: 'utc' }).setZone(timezone);
}

/** The member's own calendar date when the shift begins, YYYY-MM-DD. */
export function localDate(startUtc: string, timezone: string): string {
  const d = localStart(startUtc, timezone).toISODate();
  if (!d) throw new Error(`invalid instant or zone: ${startUtc} / ${timezone}`);
  return d;
}

export function isWeekendFor(member: Member, startUtc: string): boolean {
  const weekday = localStart(startUtc, member.timezone).weekday;
  return weekendDaysFor(member.countryCode).includes(weekday);
}

/** A shift that begins between 00:00 and 05:59 in the member's own zone. */
export function isNightFor(member: Member, startUtc: string): boolean {
  const hour = localStart(startUtc, member.timezone).hour;
  return hour >= 0 && hour < 6;
}

export type HolidayIndex = ReadonlyMap<string, string>;

/** Keyed by `COUNTRY:YYYY-MM-DD` so lookups during scoring stay O(1). */
export function indexHolidays(holidays: readonly Holiday[]): HolidayIndex {
  const index = new Map<string, string>();
  for (const h of holidays) {
    index.set(`${h.countryCode.toUpperCase()}:${h.date}`, h.name);
  }
  return index;
}

export function holidayFor(
  member: Member,
  startUtc: string,
  holidays: HolidayIndex,
): string | null {
  const key = `${member.countryCode.toUpperCase()}:${localDate(startUtc, member.timezone)}`;
  return holidays.get(key) ?? null;
}

export function zoneAbbreviation(startUtc: string, timezone: string): string {
  return localStart(startUtc, timezone).toFormat('ZZZZ');
}
