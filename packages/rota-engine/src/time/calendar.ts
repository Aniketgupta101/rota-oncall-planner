import { DateTime } from 'luxon';
import type { Holiday, Member } from '../domain/types.ts';
import { isNightHour, isWeekendDay } from './zones.ts';

export function localStart(startUtc: string, timezone: string): DateTime {
  return DateTime.fromISO(startUtc, { zone: 'utc' }).setZone(timezone);
}

/** The member's own calendar date when the shift begins, YYYY-MM-DD. */
export function localDate(startUtc: string, timezone: string): string {
  const date = localStart(startUtc, timezone).toISODate();
  if (!date) throw new Error(`invalid instant or zone: ${startUtc} / ${timezone}`);
  return date;
}

export function zoneAbbreviation(startUtc: string, timezone: string): string {
  return localStart(startUtc, timezone).toFormat('ZZZZ');
}

/**
 * One-off predicates for a single member and instant. The generator uses
 * `FactsTable` instead, which computes these once per member and slot; these
 * exist for callers that need a single answer, such as the API validating one
 * shift.
 */
export function isWeekendFor(member: Member, startUtc: string): boolean {
  return isWeekendDay(member.countryCode, localStart(startUtc, member.timezone).weekday);
}

export function isNightFor(member: Member, startUtc: string): boolean {
  return isNightHour(localStart(startUtc, member.timezone).hour);
}

export function holidayFor(
  member: Member,
  startUtc: string,
  holidays: HolidayIndex,
): string | null {
  const key = `${member.countryCode.toUpperCase()}:${localDate(startUtc, member.timezone)}`;
  return holidays.get(key) ?? null;
}

export type HolidayIndex = ReadonlyMap<string, string>;

/** Keyed `COUNTRY:YYYY-MM-DD` so lookups during scoring stay constant time. */
export function indexHolidays(holidays: readonly Holiday[]): HolidayIndex {
  const index = new Map<string, string>();
  for (const holiday of holidays) {
    index.set(`${holiday.countryCode.toUpperCase()}:${holiday.date}`, holiday.name);
  }
  return index;
}
