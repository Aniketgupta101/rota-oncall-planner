import { DateTime } from 'luxon';
import type { CoverageConfig, Slot } from '../domain/types.ts';

/**
 * One slot per shift block per day of the month.
 *
 * Day boundaries follow the reference zone, so a DST day is split across the
 * hours that actually elapsed rather than an assumed 24. Block edges are
 * rounded to whole seconds: dividing a 23- or 25-hour day by three leaves a
 * fractional millisecond otherwise, and the drift shows up later as slot
 * durations that do not sum to the month.
 */
export function buildSlots(config: CoverageConfig): Slot[] {
  const { year, month, referenceTimezone, shiftsPerDay } = config;
  if (!Number.isInteger(shiftsPerDay) || shiftsPerDay < 1) {
    throw new Error('shiftsPerDay must be a whole number of at least 1');
  }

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
    const edges = blockEdges(dayStart.toMillis(), dayEnd.toMillis(), shiftsPerDay);

    for (let block = 0; block < shiftsPerDay; block += 1) {
      slots.push({
        id: slotId(year, month, day + 1, block),
        startUtc: toUtcIso(edges[block]!),
        endUtc: toUtcIso(edges[block + 1]!),
        index: slots.length,
      });
    }
  }
  return slots;
}

/** Block boundaries in epoch ms, snapped to whole seconds, ends exact. */
function blockEdges(startMs: number, endMs: number, blocks: number): number[] {
  const edges = [startMs];
  const span = endMs - startMs;
  for (let block = 1; block < blocks; block += 1) {
    edges.push(Math.round((startMs + (span * block) / blocks) / 1000) * 1000);
  }
  edges.push(endMs);
  return edges;
}

function toUtcIso(ms: number): string {
  return DateTime.fromMillis(ms, { zone: 'utc' }).toISO({ suppressMilliseconds: true }) ?? '';
}

function slotId(year: number, month: number, day: number, block: number): string {
  return `${year}-${pad(month)}-${pad(day)}-${block}`;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function slotHours(slot: Slot): number {
  const start = DateTime.fromISO(slot.startUtc).toMillis();
  const end = DateTime.fromISO(slot.endUtc).toMillis();
  return (end - start) / 3_600_000;
}

/** Day of the month a slot belongs to, counting from 1, in the reference zone. */
export function slotDay(slot: Slot, shiftsPerDay: number): number {
  return Math.floor(slot.index / shiftsPerDay) + 1;
}
