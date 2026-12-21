export * from './domain/index.ts';
export { generateRota, type GenerateInput } from './scheduling/generator.ts';
export { buildSlots, slotDay, slotHours } from './scheduling/slots.ts';
export { buildFairnessReport } from './fairness/report.ts';
export {
  previewSwap,
  type SwapImpact,
  type SwapInput,
  type SwapViolation,
} from './swaps/preview.ts';
export {
  holidayFor,
  indexHolidays,
  isNightFor,
  isWeekendFor,
  localDate,
  localStart,
  zoneAbbreviation,
  type HolidayIndex,
} from './time/calendar.ts';
export { FactsTable, type SlotFacts } from './time/facts.ts';
export { isNightHour, isWeekendDay, nightHours, weekendDaysFor } from './time/zones.ts';
