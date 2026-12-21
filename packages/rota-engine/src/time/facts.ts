import type { Member, Slot } from '../domain/types.ts';
import { localStart, type HolidayIndex } from './calendar.ts';
import { isNightHour, weekendDaysFor } from './zones.ts';

/** What one slot means for one member, in that member's own timezone. */
export type SlotFacts = {
  localStartIso: string;
  localDate: string;
  isWeekend: boolean;
  isNight: boolean;
  holidayName: string | null;
};

/**
 * Every timezone conversion the generator needs, computed once per member and
 * slot.
 *
 * The first version converted on demand inside the candidate loop, which meant
 * the slot-ordering pass and the assignment pass each re-derived the same local
 * date, weekday and hour. Luxon zone conversion is the most expensive thing the
 * engine does, and 400 randomised months took 73 seconds. Precomputing here
 * makes it one conversion per pair and keeps every timezone rule in one file.
 */
export class FactsTable {
  private readonly rows: ReadonlyMap<string, readonly SlotFacts[]>;

  private constructor(rows: ReadonlyMap<string, readonly SlotFacts[]>) {
    this.rows = rows;
  }

  static build(
    members: readonly Member[],
    slots: readonly Slot[],
    holidays: HolidayIndex,
  ): FactsTable {
    const rows = new Map<string, readonly SlotFacts[]>();

    for (const member of members) {
      const weekendDays = weekendDaysFor(member.countryCode);
      const country = member.countryCode.toUpperCase();
      const facts: SlotFacts[] = [];

      for (const slot of slots) {
        const local = localStart(slot.startUtc, member.timezone);
        const date = local.toISODate();
        if (!date) throw new Error(`invalid instant or zone for ${member.id}: ${slot.startUtc}`);

        facts.push({
          localStartIso: local.toISO() ?? '',
          localDate: date,
          isWeekend: weekendDays.includes(local.weekday),
          isNight: isNightHour(local.hour),
          holidayName: holidays.get(`${country}:${date}`) ?? null,
        });
      }
      rows.set(member.id, facts);
    }

    return new FactsTable(rows);
  }

  for(memberId: string, slot: Slot): SlotFacts {
    const facts = this.rows.get(memberId)?.[slot.index];
    if (!facts) throw new Error(`no precomputed facts for member ${memberId}, slot ${slot.id}`);
    return facts;
  }
}
