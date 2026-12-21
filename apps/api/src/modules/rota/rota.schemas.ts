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

export const manualHolidayInput = z.object({
  countryCode: z
    .string()
    .trim()
    .length(2)
    .transform((v) => v.toUpperCase()),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the form YYYY-MM-DD'),
  name: z.string().trim().min(1).max(120),
});

export type CoverageInput = z.infer<typeof coverageInput>;
