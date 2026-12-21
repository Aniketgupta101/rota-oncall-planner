import { describe, expect, test } from 'bun:test';
import { generateRota } from '../src/scheduling/generator.ts';
import { previewSwap } from '../src/swaps/preview.ts';
import { buildFairnessReport } from '../src/fairness/report.ts';
import { FactsTable } from '../src/time/facts.ts';
import { indexHolidays } from '../src/time/calendar.ts';
import { config, holiday, team } from './builders.ts';

const march = config({ year: 2026, month: 3 });

function baseRota(holidays = [] as ReturnType<typeof holiday>[]) {
  return generateRota({ config: march, members: team, holidays });
}

function twoDifferentSlots(rota: ReturnType<typeof baseRota>) {
  const a = rota.assignments.find((x) => x.memberId !== null);
  const b = rota.assignments.find((x) => x.memberId !== null && x.memberId !== a?.memberId);
  if (!a || !b) throw new Error('fixture needs two slots held by different people');
  return { a, b };
}

describe('previewSwap', () => {
  test('returns before and after fairness without changing the rota', () => {
    const rota = baseRota();
    const { a, b } = twoDifferentSlots(rota);
    const snapshot = rota.assignments.map((x) => x.memberId);

    const impact = previewSwap({
      config: march,
      members: team,
      slots: rota.slots,
      assignments: rota.assignments,
      holidays: [],
      slotAId: a.slotId,
      slotBId: b.slotId,
    });

    expect(impact.before.spreadScore).toBe(rota.fairness.spreadScore);
    expect(rota.assignments.map((x) => x.memberId)).toEqual(snapshot);
    expect(impact.spreadChange).toBe(
      Math.round((impact.after.spreadScore - impact.before.spreadScore) * 100) / 100,
    );
  });

  test('the predicted after-state matches actually applying the swap', () => {
    const rota = baseRota();
    const { a, b } = twoDifferentSlots(rota);

    const impact = previewSwap({
      config: march,
      members: team,
      slots: rota.slots,
      assignments: rota.assignments,
      holidays: [],
      slotAId: a.slotId,
      slotBId: b.slotId,
    });

    const applied = rota.assignments.map((x) => {
      if (x.slotId === a.slotId) return { ...x, memberId: b.memberId };
      if (x.slotId === b.slotId) return { ...x, memberId: a.memberId };
      return x;
    });
    const facts = FactsTable.build(team, rota.slots, indexHolidays([]));
    const actual = buildFairnessReport(team, rota.slots, applied, facts);

    expect(impact.after.perMember.map((m) => [m.memberName, m.shifts])).toEqual(
      actual.perMember.map((m) => [m.memberName, m.shifts]),
    );
  });

  test('total shift count never changes in a one-for-one swap', () => {
    const rota = baseRota();
    const { a, b } = twoDifferentSlots(rota);
    const impact = previewSwap({
      config: march,
      members: team,
      slots: rota.slots,
      assignments: rota.assignments,
      holidays: [],
      slotAId: a.slotId,
      slotBId: b.slotId,
    });
    const sum = (r: typeof impact.before) => r.perMember.reduce((t, m) => t + m.shifts, 0);
    expect(sum(impact.after)).toBe(sum(impact.before));
  });

  test('flags a swap that would put someone on their own public holiday', () => {
    const rota = baseRota();
    const indian = rota.assignments.find((x) => x.memberId === 'm1');
    const other = rota.assignments.find((x) => x.memberId !== null && x.memberId !== 'm1');
    if (!indian || !other) throw new Error('fixture');

    const otherDate = other.slotId.slice(0, 10);
    const impact = previewSwap({
      config: march,
      members: team,
      slots: rota.slots,
      assignments: rota.assignments,
      holidays: [holiday('IN', otherDate, 'Holi')],
      slotAId: indian.slotId,
      slotBId: other.slotId,
    });

    expect(impact.allowed).toBe(false);
    expect(impact.violations.some((v) => v.memberId === 'm1' && v.rule.includes('Holi'))).toBe(
      true,
    );
  });

  test('allows a clean swap between two engineers', () => {
    const rota = baseRota();
    const { a, b } = twoDifferentSlots(rota);
    const impact = previewSwap({
      config: march,
      members: team,
      slots: rota.slots,
      assignments: rota.assignments,
      holidays: [],
      slotAId: a.slotId,
      slotBId: b.slotId,
    });
    expect(impact.violations).toHaveLength(0);
    expect(impact.allowed).toBe(true);
    expect(impact.coverageChange).toBe(0);
  });

  test.each([
    ['the same shift twice', (id: string) => ({ slotAId: id, slotBId: id })],
    ['a shift that does not exist', (id: string) => ({ slotAId: id, slotBId: 'nope' })],
  ])('rejects %s', (_label, pick) => {
    const rota = baseRota();
    const first = rota.assignments.find((x) => x.memberId !== null);
    if (!first) throw new Error('fixture');
    expect(() =>
      previewSwap({
        config: march,
        members: team,
        slots: rota.slots,
        assignments: rota.assignments,
        holidays: [],
        ...pick(first.slotId),
      }),
    ).toThrow();
  });

  test('rejects a swap between two shifts held by the same person', () => {
    const rota = baseRota();
    const mine = rota.assignments.filter((x) => x.memberId === 'm1');
    expect(mine.length).toBeGreaterThan(1);
    expect(() =>
      previewSwap({
        config: march,
        members: team,
        slots: rota.slots,
        assignments: rota.assignments,
        holidays: [],
        slotAId: mine[0]!.slotId,
        slotBId: mine[1]!.slotId,
      }),
    ).toThrow('same person');
  });
});
