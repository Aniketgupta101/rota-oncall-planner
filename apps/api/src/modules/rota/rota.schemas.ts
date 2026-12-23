import { z } from 'zod';

export const monthInput = z.object({
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
});

export const coverageInput = monthInput.extend({
  referenceTimezone: z.string().min(1).default('UTC'),
  /** 1 = one person per day; up to 4 blocks for follow-the-sun style cover. */
  shiftsPerDay: z.number().int().min(1).max(4).default(1),
  maxConsecutiveDays: z.number().int().min(1).max(31).default(2),
});

function isRealIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export const manualHolidayInput = z.object({
  countryCode: z
    .string()
    .trim()
    .length(2, 'Use a two-letter ISO country code, for example IN')
    .regex(/^[A-Za-z]{2}$/, 'Use a two-letter ISO country code, for example IN')
    .transform((v) => v.toUpperCase()),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the form YYYY-MM-DD')
    .refine(isRealIsoDate, 'Enter a real calendar date (YYYY-MM-DD)'),
  name: z.string().trim().min(1, 'Holiday name is required').max(120),
});

export type CoverageInput = z.infer<typeof coverageInput>;
