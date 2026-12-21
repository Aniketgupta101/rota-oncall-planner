/**
 * Weekend days per country as Luxon weekday numbers (1 = Monday, 7 = Sunday).
 *
 * The Gulf is not uniform and this is the kind of detail that quietly makes a
 * rota unfair: Saudi Arabia, Qatar, Kuwait, Bahrain, Oman and Yemen rest
 * Friday-Saturday, while the UAE moved to Saturday-Sunday in January 2022.
 */
const weekendByCountry: Record<string, readonly number[]> = {
  SA: [5, 6],
  QA: [5, 6],
  KW: [5, 6],
  BH: [5, 6],
  OM: [5, 6],
  YE: [5, 6],
  IL: [5, 6],
  AE: [6, 7],
};

const defaultWeekend: readonly number[] = [6, 7];

export function weekendDaysFor(countryCode: string): readonly number[] {
  return weekendByCountry[countryCode.toUpperCase()] ?? defaultWeekend;
}

/** Local hours [start, end) that count as night for the quiet-hours penalty. */
export const nightHours = { start: 0, end: 6 } as const;

/** Single definition of "weekend", used by both the bulk and one-off paths. */
export function isWeekendDay(countryCode: string, weekday: number): boolean {
  return weekendDaysFor(countryCode).includes(weekday);
}

/** Single definition of "night", used by both the bulk and one-off paths. */
export function isNightHour(hour: number): boolean {
  return hour >= nightHours.start && hour < nightHours.end;
}
