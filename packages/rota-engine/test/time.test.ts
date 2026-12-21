import { describe, expect, test } from 'bun:test';
import { isNightFor, isWeekendFor, localDate, weekendDaysFor } from '../src/time/index.ts';
import { member } from './builders.ts';

describe('weekendDaysFor', () => {
  test('Saudi Arabia rests Friday and Saturday', () => {
    expect(weekendDaysFor('SA')).toEqual([5, 6]);
  });

  test('the UAE moved to Saturday and Sunday in 2022', () => {
    expect(weekendDaysFor('AE')).toEqual([6, 7]);
  });

  test('unknown countries fall back to Saturday and Sunday', () => {
    expect(weekendDaysFor('IN')).toEqual([6, 7]);
    expect(weekendDaysFor('zz')).toEqual([6, 7]);
  });
});

describe('localDate', () => {
  test('a late UTC instant is already the next day in India', () => {
    expect(localDate('2026-03-10T20:00:00Z', 'Asia/Kolkata')).toBe('2026-03-11');
    expect(localDate('2026-03-10T20:00:00Z', 'UTC')).toBe('2026-03-10');
  });

  test('an early UTC instant is still the previous day in New York', () => {
    expect(localDate('2026-03-10T02:00:00Z', 'America/New_York')).toBe('2026-03-09');
  });

  test('handles half-hour offsets', () => {
    expect(localDate('2026-03-10T18:45:00Z', 'Asia/Kolkata')).toBe('2026-03-11');
    // Kathmandu is UTC+5:45, so 18:10Z is still 23:55 the same day.
    expect(localDate('2026-03-10T18:10:00Z', 'Asia/Kathmandu')).toBe('2026-03-10');
    expect(localDate('2026-03-10T18:20:00Z', 'Asia/Kathmandu')).toBe('2026-03-11');
  });
});

describe('isWeekendFor', () => {
  // 2026-03-06 is a Friday, 2026-03-07 a Saturday, 2026-03-08 a Sunday.
  const saudi = member('s', { countryCode: 'SA', timezone: 'Asia/Riyadh' });
  const german = member('g', { countryCode: 'DE', timezone: 'Europe/Berlin' });

  test('Friday is the weekend in Saudi Arabia but not in Germany', () => {
    expect(isWeekendFor(saudi, '2026-03-06T09:00:00Z')).toBe(true);
    expect(isWeekendFor(german, '2026-03-06T09:00:00Z')).toBe(false);
  });

  test('Sunday is the weekend in Germany but not in Saudi Arabia', () => {
    expect(isWeekendFor(german, '2026-03-08T09:00:00Z')).toBe(true);
    expect(isWeekendFor(saudi, '2026-03-08T09:00:00Z')).toBe(false);
  });

  test('weekend is judged by the member local date, not UTC', () => {
    // Friday 23:00 UTC is already Saturday 04:30 in Kolkata.
    const indian = member('i');
    expect(isWeekendFor(indian, '2026-03-06T23:00:00Z')).toBe(true);
  });
});

describe('isNightFor', () => {
  test('counts a start between midnight and 06:00 local', () => {
    const indian = member('i');
    expect(isNightFor(indian, '2026-03-09T21:00:00Z')).toBe(true); // 02:30 IST
    expect(isNightFor(indian, '2026-03-09T06:00:00Z')).toBe(false); // 11:30 IST
  });

  test('the same instant is night for one member and daytime for another', () => {
    const instant = '2026-03-09T22:00:00Z';
    expect(isNightFor(member('i', { timezone: 'Asia/Kolkata' }), instant)).toBe(true);
    expect(isNightFor(member('u', { timezone: 'America/New_York' }), instant)).toBe(false);
  });
});
