import { describe, expect, test } from 'bun:test';
import { generateRota } from '../src/scheduling/generator.ts';
import { buildSlots, slotHours } from '../src/scheduling/slots.ts';
import { holidayFor, indexHolidays } from '../src/time/index.ts';
import type { CoverageConfig, Holiday, Member } from '../src/domain/types.ts';

/** Deterministic PRNG so a failure can be reproduced from its case number. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const zones = [
  ['IN', 'Asia/Kolkata'],
  ['AE', 'Asia/Dubai'],
  ['SA', 'Asia/Riyadh'],
  ['QA', 'Asia/Qatar'],
  ['DE', 'Europe/Berlin'],
  ['GB', 'Europe/London'],
  ['US', 'America/New_York'],
  ['US', 'America/Los_Angeles'],
  ['NP', 'Asia/Kathmandu'],
  ['AU', 'Australia/Adelaide'],
  ['BR', 'America/Sao_Paulo'],
  ['NZ', 'Pacific/Auckland'],
] as const;

function buildCase(seed: number) {
  const r = rng(seed);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;

  const memberCount = 2 + Math.floor(r() * 9);
  const members: Member[] = Array.from({ length: memberCount }, (_, i) => {
    const [countryCode, timezone] = pick(zones);
    return {
      id: `m${String(i).padStart(2, '0')}`,
      name: `Member ${i}`,
      countryCode,
      timezone,
      active: r() > 0.12,
    };
  });

  const config: CoverageConfig = {
    year: 2024 + Math.floor(r() * 4),
    month: 1 + Math.floor(r() * 12),
    referenceTimezone: pick(['UTC', 'Asia/Kolkata', 'Europe/Berlin', 'America/New_York']),
    shiftsPerDay: pick([1, 1, 1, 2, 3, 4]),
    maxConsecutiveDays: 1 + Math.floor(r() * 4),
  };

  const holidays: Holiday[] = [];
  for (const m of members) {
    const count = Math.floor(r() * 4);
    for (let i = 0; i < count; i += 1) {
      const day = 1 + Math.floor(r() * 28);
      holidays.push({
        countryCode: m.countryCode,
        date: `${config.year}-${String(config.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        name: 'Generated holiday',
      });
    }
  }

  return { members, config, holidays };
}

const CASES = 400;

/**
 * The two tests that generate a second rota per case do roughly twice the work
 * of the others and exceed the 5s default when the whole suite runs together.
 * The limit is raised explicitly rather than by thinning the cases, because
 * determinism is the property most worth checking broadly.
 */
const DOUBLE_WORK_TIMEOUT_MS = 30_000;

describe(`engine invariants across ${CASES} randomised teams and months`, () => {
  const cases = Array.from({ length: CASES }, (_, i) => buildCase(i + 1));
  // Generated once and shared: regenerating inside every assertion made the
  // suite do the same work eleven times over.
  const rotas = cases.map((c) => generateRota(c));

  test('every slot is accounted for exactly once', () => {
    for (const [i] of cases.entries()) {
      const rota = rotas[i]!;
      const slotIds = rota.slots.map((s) => s.id);
      const assignedIds = rota.assignments.map((a) => a.slotId);
      expect(assignedIds.length, `case ${i + 1}`).toBe(slotIds.length);
      expect(new Set(assignedIds).size, `case ${i + 1}`).toBe(slotIds.length);
      expect([...assignedIds].sort()).toEqual([...slotIds].sort());
    }
  });

  test('a holiday assignment only happens when nobody else could cover, and is flagged', () => {
    for (const [i, c] of cases.entries()) {
      const rota = rotas[i]!;
      const index = indexHolidays(c.holidays);
      const byId = new Map(c.members.map((m) => [m.id, m]));
      const slotById = new Map(rota.slots.map((s) => [s.id, s]));

      for (const a of rota.assignments) {
        if (a.memberId === null) continue;
        const member = byId.get(a.memberId)!;
        const slot = slotById.get(a.slotId)!;
        const onHoliday = holidayFor(member, slot.startUtc, index);
        if (onHoliday === null) continue;

        const where = `case ${i + 1} slot ${a.slotId}`;
        // It must be visible to the lead, never silent.
        expect(a.isHolidayForAssignee, where).toBe(true);
        expect(a.reason.summary, where).toContain('nobody else could cover');

        // And it is only reachable when every other member was already ruled
        // out by a rule that is not their holiday.
        for (const other of c.members) {
          if (other.id === member.id) continue;
          const note = a.reason.considered.find((x) => x.memberId === other.id);
          if (note && note.blockedBy === null) {
            expect(
              holidayFor(other, slot.startUtc, index),
              `${where} rival ${other.id}`,
            ).not.toBeNull();
          }
        }
      }
    }
  });

  test('the fallback pass never leaves a slot open that someone could have taken', () => {
    for (const [i] of cases.entries()) {
      const rota = rotas[i]!;
      for (const a of rota.assignments) {
        if (a.memberId !== null) continue;
        // Every candidate must have been blocked by something other than a
        // holiday, since a holiday alone is relaxed on the second pass.
        for (const note of a.reason.considered) {
          expect(note.blockedBy, `case ${i + 1} slot ${a.slotId}`).not.toBeNull();
          expect(note.blockedBy, `case ${i + 1} slot ${a.slotId}`).not.toContain('public holiday');
        }
      }
    }
  });

  test('nobody is on call twice on the same day', () => {
    for (const [i] of cases.entries()) {
      const rota = rotas[i]!;
      const seen = new Set<string>();
      for (const a of rota.assignments) {
        if (a.memberId === null) continue;
        const day = a.slotId.slice(0, 10);
        const key = `${a.memberId}:${day}`;
        expect(seen.has(key), `case ${i + 1} ${key}`).toBe(false);
        seen.add(key);
      }
    }
  });

  test('the consecutive-day cap is never exceeded', () => {
    for (const [i, c] of cases.entries()) {
      const rota = rotas[i]!;
      const daysByMember = new Map<string, number[]>();
      for (const a of rota.assignments) {
        if (a.memberId === null) continue;
        const day = Number(a.slotId.slice(8, 10));
        const list = daysByMember.get(a.memberId) ?? [];
        if (!list.includes(day)) list.push(day);
        daysByMember.set(a.memberId, list);
      }
      for (const [memberId, days] of daysByMember) {
        days.sort((x, y) => x - y);
        let run = 1;
        for (let k = 1; k < days.length; k += 1) {
          run = days[k]! === days[k - 1]! + 1 ? run + 1 : 1;
          expect(run, `case ${i + 1} member ${memberId}`).toBeLessThanOrEqual(
            c.config.maxConsecutiveDays,
          );
        }
      }
    }
  });

  test('inactive members are never assigned', () => {
    for (const [i, c] of cases.entries()) {
      const rota = rotas[i]!;
      const inactive = new Set(c.members.filter((m) => !m.active).map((m) => m.id));
      for (const a of rota.assignments) {
        if (a.memberId !== null) expect(inactive.has(a.memberId), `case ${i + 1}`).toBe(false);
      }
    }
  });

  test(
    'the same input always produces the same rota',
    () => {
      for (const [i, c] of cases.entries()) {
        const a = rotas[i]!;
        const b = generateRota(c);
        expect(
          a.assignments.map((x) => x.memberId),
          `case ${i + 1}`,
        ).toEqual(b.assignments.map((x) => x.memberId));
        expect(a.fairness.spreadScore).toBe(b.fairness.spreadScore);
      }
    },
    DOUBLE_WORK_TIMEOUT_MS,
  );

  test(
    'member order in the input does not change the result',
    () => {
      for (const [i, c] of cases.entries()) {
        const a = rotas[i]!;
        const b = generateRota({ ...c, members: [...c.members].reverse() });
        expect(
          a.assignments.map((x) => x.memberId),
          `case ${i + 1}`,
        ).toEqual(b.assignments.map((x) => x.memberId));
      }
    },
    DOUBLE_WORK_TIMEOUT_MS,
  );

  test('the fairness report matches the assignments it describes', () => {
    for (const [i] of cases.entries()) {
      const rota = rotas[i]!;
      const counted = new Map<string, number>();
      let open = 0;
      for (const a of rota.assignments) {
        if (a.memberId === null) {
          open += 1;
          continue;
        }
        counted.set(a.memberId, (counted.get(a.memberId) ?? 0) + 1);
      }
      expect(rota.fairness.openSlots, `case ${i + 1}`).toBe(open);
      for (const load of rota.fairness.perMember) {
        expect(load.shifts, `case ${i + 1} ${load.memberId}`).toBe(counted.get(load.memberId) ?? 0);
      }
      const totalCounted = [...counted.values()].reduce((t, n) => t + n, 0);
      const totalReported = rota.fairness.perMember.reduce((t, l) => t + l.shifts, 0);
      expect(totalReported).toBe(totalCounted);
    }
  });

  test('every assignment carries an explanation', () => {
    for (const [i] of cases.entries()) {
      const rota = rotas[i]!;
      for (const a of rota.assignments) {
        expect(a.reason.summary.length, `case ${i + 1} ${a.slotId}`).toBeGreaterThan(10);
        if (a.memberId !== null) {
          expect(a.reason.breakdown, `case ${i + 1} ${a.slotId}`).not.toBeNull();
          expect(a.localStartIso).not.toBeNull();
        }
      }
    }
  });

  test('slots tile the month with no gap or overlap', () => {
    for (const [i, c] of cases.entries()) {
      const slots = buildSlots(c.config);
      for (let k = 1; k < slots.length; k += 1) {
        expect(slots[k]!.startUtc, `case ${i + 1}`).toBe(slots[k - 1]!.endUtc);
      }
      // Compare against the month's real elapsed time rather than a guess, so
      // a DST month is checked exactly instead of with a slack window.
      const first = slots[0]!;
      const last = slots.at(-1)!;
      const elapsed = (Date.parse(last.endUtc) - Date.parse(first.startUtc)) / 3_600_000;
      const total = slots.reduce((t, s) => t + slotHours(s), 0);
      expect(Math.abs(total - elapsed), `case ${i + 1}`).toBeLessThan(0.001);
      expect(elapsed).toBeGreaterThanOrEqual(28 * 24 - 1);
      expect(elapsed).toBeLessThanOrEqual(31 * 24 + 1);
    }
  });

  test('an open slot always says why nobody could take it', () => {
    for (const [i] of cases.entries()) {
      const rota = rotas[i]!;
      for (const a of rota.assignments) {
        if (a.memberId !== null) continue;
        expect(a.reason.summary, `case ${i + 1}`).toContain('hard rule');
        expect(
          a.reason.considered.every((x) => x.blockedBy !== null),
          `case ${i + 1}`,
        ).toBe(true);
      }
    }
  });
});
