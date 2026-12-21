import { describe, expect, test } from 'bun:test';
import { buildSlots, slotHours } from '../src/scheduling/slots.ts';
import { config } from './builders.ts';

describe('buildSlots', () => {
  test.each([
    [2026, 1, 31],
    [2026, 2, 28],
    [2024, 2, 29],
    [2026, 4, 30],
  ])('%i-%i produces %i daily slots', (year, month, expected) => {
    expect(buildSlots(config({ year, month })).length).toBe(expected);
  });

  test('slots are contiguous and cover the whole month', () => {
    const slots = buildSlots(config({ year: 2026, month: 4 }));
    const first = slots[0];
    const last = slots.at(-1);
    expect(first?.startUtc).toBe('2026-04-01T00:00:00Z');
    expect(last?.endUtc).toBe('2026-05-01T00:00:00Z');

    for (let i = 1; i < slots.length; i += 1) {
      expect(slots[i]?.startUtc).toBe(slots[i - 1]?.endUtc ?? '');
    }
  });

  test('shiftsPerDay splits each day evenly', () => {
    const slots = buildSlots(config({ year: 2026, month: 4, shiftsPerDay: 3 }));
    expect(slots.length).toBe(90);
    expect(slots[0]?.startUtc).toBe('2026-04-01T00:00:00Z');
    expect(slots[1]?.startUtc).toBe('2026-04-01T08:00:00Z');
    expect(slots[2]?.startUtc).toBe('2026-04-01T16:00:00Z');
    expect(slots.every((s) => slotHours(s) === 8)).toBe(true);
  });

  test('a spring-forward day is 23 hours, not 24', () => {
    // Europe/Berlin loses an hour on 2026-03-29.
    const slots = buildSlots(config({ year: 2026, month: 3, referenceTimezone: 'Europe/Berlin' }));
    const springForward = slots.find((s) => s.id === '2026-03-29-0');
    expect(springForward).toBeDefined();
    expect(slotHours(springForward!)).toBe(23);
    expect(slots.length).toBe(31);
  });

  test('an autumn fall-back day is 25 hours', () => {
    // Europe/Berlin gains an hour on 2026-10-25.
    const slots = buildSlots(config({ year: 2026, month: 10, referenceTimezone: 'Europe/Berlin' }));
    const fallBack = slots.find((s) => s.id === '2026-10-25-0');
    expect(fallBack).toBeDefined();
    expect(slotHours(fallBack!)).toBe(25);
  });

  test('the month still runs edge to edge across a DST change', () => {
    const slots = buildSlots(config({ year: 2026, month: 3, referenceTimezone: 'Europe/Berlin' }));
    for (let i = 1; i < slots.length; i += 1) {
      expect(slots[i]?.startUtc).toBe(slots[i - 1]?.endUtc ?? '');
    }
  });

  test('rejects a zero shiftsPerDay instead of producing nothing', () => {
    expect(() => buildSlots(config({ shiftsPerDay: 0 }))).toThrow();
  });
});
