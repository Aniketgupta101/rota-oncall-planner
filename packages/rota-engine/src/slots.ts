import { DateTime } from 'luxon';
import type { CoverageConfig, Slot } from './types.ts';

/**
 * One slot per shift block per day of the month. Day boundaries follow the
 * reference zone, so a DST day is split across the real elapsed hours rather
 * than an assumed 24.
 */
export function buildSlots(config: CoverageConfig): Slot[] {
  const { year, month, referenceTimezone, shiftsPerDay } = config;
  if (shiftsPerDay < 1) throw new Error('shiftsPerDay must be at least 1');

  const firstDay = DateTime.fromObject(
    { year, month, day: 1 },
    { zone: referenceTimezone },
  ).startOf('day');
  if (!firstDay.isValid) {
    throw new Error(`invalid month or zone: ${year}-${month} ${referenceTimezone}`);
  }

  const dayCount = firstDay.daysInMonth;
  if (!dayCount) throw new Error(`cannot size month ${year}-${month}`);

  const slots: Slot[] = [];
  for (let day = 0; day < dayCount; day += 1) {
    const dayStart = firstDay.plus({ days: day });
    const dayEnd = firstDay.plus({ days: day + 1 });
    const spanMs = dayEnd.toMillis() - dayStart.toMillis();
    const blockMs = spanMs / shiftsPerDay;

    for (let block = 0; block < shiftsPerDay; block += 1) {
      const start = dayStart.plus({ milliseconds: block * blockMs });
      const end =
        block === shiftsPerDay - 1
          ? dayEnd
          : dayStart.plus({ milliseconds: (block + 1) * blockMs });
      slots.push({
        id: `${year}-${String(month).padStart(2, '0')}-${String(day + 1).padStart(2, '0')}-${block}`,
        startUtc: start.toUTC().toISO({ suppressMilliseconds: true }) ?? '',
        endUtc: end.toUTC().toISO({ suppressMilliseconds: true }) ?? '',
        index: slots.length,
      });
    }
  }
  return slots;
}

export function slotHours(slot: Slot): number {
  const start = DateTime.fromISO(slot.startUtc);
  const end = DateTime.fromISO(slot.endUtc);
  return (end.toMillis() - start.toMillis()) / 3_600_000;
}
