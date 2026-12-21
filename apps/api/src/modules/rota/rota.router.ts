import { z } from 'zod';
import { generateRota, previewSwap } from '@rota/engine';
import type { Member } from '@rota/engine';
import { publicProcedure, router } from '../../trpc/procedures.ts';
import { resolveHolidays } from '../holidays/holiday.service.ts';

const memberInput = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  countryCode: z.string().length(2),
  timezone: z.string().min(1),
  active: z.boolean().default(true),
});

const coverageInput = z.object({
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  referenceTimezone: z.string().min(1).default('UTC'),
  shiftsPerDay: z.number().int().min(1).max(4).default(1),
  maxConsecutiveDays: z.number().int().min(1).max(31).default(2),
});

const manualHolidayInput = z.object({
  countryCode: z.string().length(2),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  name: z.string().min(1),
});

/**
 * Generation is exposed as a pure "preview" here: it takes members and coverage
 * and returns a rota without persisting. Phase 3 adds the stored equivalent on
 * top of the same engine call, so the logic stays in one place.
 */
export const rotaRouter = router({
  generate: publicProcedure
    .input(
      z.object({
        config: coverageInput,
        members: z.array(memberInput).min(1),
        manualHolidays: z.array(manualHolidayInput).default([]),
      }),
    )
    .mutation(async ({ input }) => {
      const members: Member[] = input.members;
      const { holidays, coverage } = await resolveHolidays(
        members.map((m) => m.countryCode),
        input.config.year,
        { manual: input.manualHolidays },
      );

      const rota = generateRota({ config: input.config, members, holidays });
      return { rota, holidayCoverage: coverage };
    }),

  previewSwap: publicProcedure
    .input(
      z.object({
        config: coverageInput,
        members: z.array(memberInput).min(2),
        slotAId: z.string().min(1),
        slotBId: z.string().min(1),
        manualHolidays: z.array(manualHolidayInput).default([]),
      }),
    )
    .mutation(async ({ input }) => {
      const members: Member[] = input.members;
      const { holidays } = await resolveHolidays(
        members.map((m) => m.countryCode),
        input.config.year,
        { manual: input.manualHolidays },
      );

      const rota = generateRota({ config: input.config, members, holidays });
      return previewSwap({
        config: input.config,
        members,
        slots: rota.slots,
        assignments: rota.assignments,
        holidays,
        slotAId: input.slotAId,
        slotBId: input.slotBId,
      });
    }),

  holidayCoverage: publicProcedure
    .input(z.object({ countryCodes: z.array(z.string().length(2)).min(1), year: z.number().int() }))
    .query(async ({ input }) => {
      const { coverage } = await resolveHolidays(input.countryCodes, input.year);
      return coverage;
    }),
});
