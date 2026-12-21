import { describe, expect, test } from 'bun:test';
import { generateRota } from '../src/scheduling/generator.ts';
import { config, holiday, member, team } from './builders.ts';

const march = config({ year: 2026, month: 3 });

describe('generateRota', () => {
  test('fills every slot when the team is big enough', () => {
    const rota = generateRota({ config: march, members: team, holidays: [] });
    expect(rota.assignments.length).toBe(31);
    expect(rota.assignments.every((a) => a.memberId !== null)).toBe(true);
    expect(rota.fairness.openSlots).toBe(0);
  });

  test('is deterministic: the same input gives the same rota', () => {
    const a = generateRota({ config: march, members: team, holidays: [] });
    const b = generateRota({ config: march, members: [...team].reverse(), holidays: [] });
    expect(a.assignments.map((x) => x.memberId)).toEqual(b.assignments.map((x) => x.memberId));
  });

  test('never assigns a member on their own local public holiday', () => {
    const holidays = [
      holiday('IN', '2026-03-04', 'Holi'),
      holiday('IN', '2026-03-05', 'Holi'),
      holiday('DE', '2026-03-10', 'Test Day'),
    ];
    const rota = generateRota({ config: march, members: team, holidays });

    const onHoliday = rota.assignments.filter(
      (a) =>
        (a.slotId.startsWith('2026-03-04') || a.slotId.startsWith('2026-03-05')) &&
        a.memberId === 'm1',
    );
    expect(onHoliday).toHaveLength(0);
    expect(rota.assignments.find((a) => a.slotId === '2026-03-10-0')?.memberId).not.toBe('m4');
  });

  test('records the blocking rule in the reason, not just the winner', () => {
    const holidays = [holiday('IN', '2026-03-04', 'Holi')];
    const rota = generateRota({ config: march, members: team, holidays });
    const slot = rota.assignments.find((a) => a.slotId === '2026-03-04-0');
    const blocked = slot?.reason.considered.find((c) => c.memberId === 'm1');
    expect(blocked?.blockedBy).toContain('Holi');
  });

  test('respects the consecutive-day cap', () => {
    const two = [member('a'), member('b')];
    const rota = generateRota({
      config: config({ year: 2026, month: 3, maxConsecutiveDays: 1 }),
      members: two,
      holidays: [],
    });
    const ids = rota.assignments.map((a) => a.memberId);
    for (let i = 1; i < ids.length; i += 1) {
      if (ids[i] !== null) expect(ids[i]).not.toBe(ids[i - 1]);
    }
  });

  test('leaves a slot open with a reason rather than breaking a hard rule', () => {
    const solo = [member('a')];
    const rota = generateRota({
      config: config({ year: 2026, month: 3, maxConsecutiveDays: 1 }),
      members: solo,
      holidays: [],
    });
    const open = rota.assignments.filter((a) => a.memberId === null);
    expect(open.length).toBeGreaterThan(0);
    expect(open[0]?.reason.summary).toContain('hard rule');
    expect(rota.fairness.openSlots).toBe(open.length);
  });

  test('skips inactive members entirely', () => {
    const members = [...team.slice(0, 4), member('m9', { active: false })];
    const rota = generateRota({ config: march, members, holidays: [] });
    expect(rota.assignments.some((a) => a.memberId === 'm9')).toBe(false);
  });

  test('spreads the month evenly across a five-person team', () => {
    const rota = generateRota({ config: march, members: team, holidays: [] });
    expect(rota.fairness.shiftSpread).toBeLessThanOrEqual(1);
  });

  test('shares weekend duty rather than giving it to the same person', () => {
    const rota = generateRota({ config: march, members: team, holidays: [] });
    expect(rota.fairness.weekendSpread).toBeLessThanOrEqual(2);
  });

  test('every assignment carries a readable reason', () => {
    const rota = generateRota({ config: march, members: team, holidays: [] });
    for (const a of rota.assignments) {
      expect(a.reason.summary.length).toBeGreaterThan(10);
      expect(a.reason.considered.length).toBe(team.length);
      if (a.memberId !== null) expect(a.reason.breakdown).not.toBeNull();
    }
  });

  test('a rota with no holidays is fairer than one that blocks a whole team', () => {
    const blocked = Array.from({ length: 31 }, (_, i) =>
      holiday('IN', `2026-03-${String(i + 1).padStart(2, '0')}`, 'Blocked'),
    );
    const fair = generateRota({ config: march, members: team, holidays: [] });
    const unfair = generateRota({ config: march, members: team, holidays: blocked });
    expect(unfair.fairness.spreadScore).toBeGreaterThanOrEqual(fair.fairness.spreadScore);
    expect(unfair.assignments.some((a) => a.memberId === 'm1')).toBe(false);
  });
});

describe('fairness scoring', () => {
  test('night spread ignores members who can never receive a night shift', () => {
    const rota = generateRota({ config: march, members: team, holidays: [] });
    const us = rota.fairness.perMember.find((m) => m.memberName === 'Dana Whitfield');
    const berlin = rota.fairness.perMember.find((m) => m.memberName === 'Lena Fischer');

    // At a UTC day boundary the New York member never starts at night, so the
    // raw max-minus-min would be their 0 against everyone else's count.
    expect(us?.nightShifts).toBe(0);
    expect(berlin?.nightShifts).toBeGreaterThan(0);
    expect(rota.fairness.nightSpread).toBeLessThan(berlin?.nightShifts ?? 0);
  });

  test('the headline score stays low for an evenly shared month', () => {
    const rota = generateRota({ config: march, members: team, holidays: [] });
    expect(rota.fairness.spreadScore).toBeLessThanOrEqual(5);
  });

  test('reasons describe the moment the slot was decided, not the calendar day', () => {
    const rota = generateRota({ config: march, members: team, holidays: [] });
    const assigned = rota.assignments.filter((a) => a.memberId !== null);
    expect(assigned.some((a) => a.reason.summary.includes('when this day was decided'))).toBe(true);
  });
});
