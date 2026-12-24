import { describe, expect, test } from 'bun:test';
import { crossesDay, dateOnly, monthLabel, timeOnly, toIso, zoneLabel } from '../src/lib/format.ts';

describe('mobile time formatting', () => {
  test('crossesDay detects when UTC midnight is already the next day or previous day locally', () => {
    // 2027-03-01T00:00:00Z is Mar 1 in Asia/Kolkata (05:30) and Feb 28 in America/New_York (19:00)
    const utcMidnight = '2027-03-01T00:00:00.000Z';
    expect(crossesDay(utcMidnight, 'Asia/Kolkata', 'America/New_York')).toBe(true);
    expect(crossesDay(utcMidnight, 'Asia/Kolkata', 'Europe/London')).toBe(false);
  });

  test('timeOnly and dateOnly render in the requested IANA zone', () => {
    const iso = '2027-03-01T00:00:00.000Z';
    expect(timeOnly(iso, 'Asia/Kolkata')).toBe('05:30');
    expect(timeOnly(iso, 'America/New_York')).toBe('19:00');
    expect(dateOnly(iso, 'America/New_York')).toContain('28 Feb');
  });

  test('zoneLabel returns a non-empty timezone label', () => {
    expect(zoneLabel('2027-03-01T00:00:00.000Z', 'Asia/Dubai').length).toBeGreaterThan(0);
  });

  test('monthLabel formats month and year cleanly', () => {
    expect(monthLabel(2027, 3)).toBe('March 2027');
  });

  test('toIso normalizes Date and string timestamps', () => {
    const d = new Date('2027-03-01T00:00:00.000Z');
    expect(toIso(d)).toBe('2027-03-01T00:00:00.000Z');
    expect(toIso('2027-03-01T00:00:00.000Z')).toBe('2027-03-01T00:00:00.000Z');
  });
});
