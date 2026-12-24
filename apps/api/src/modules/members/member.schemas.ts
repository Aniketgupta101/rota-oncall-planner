import { z } from 'zod';

/**
 * Validated against the runtime's own IANA database rather than a bundled
 * list, so it cannot drift as zones are added or renamed.
 */
const ianaTimezone = z.string().refine(
  (value) => {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: value });
      return true;
    } catch {
      return false;
    }
  },
  { message: 'Not a valid IANA timezone, for example Asia/Kolkata' },
);

const countryCode = z
  .string()
  .trim()
  .length(2, 'Use a two-letter ISO country code, for example IN')
  .regex(/^[A-Za-z]{2}$/, 'Use a two-letter ISO country code, for example IN')
  .transform((v) => v.toUpperCase());

export const createMemberInput = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  email: z.string().trim().email('Enter a valid email address').max(200),
  countryCode,
  timezone: ianaTimezone,
  role: z.enum(['lead', 'engineer']).default('engineer'),
});

/**
 * Starting a team. The email is not accepted from the client: it is the
 * caller's own, so the account and the member it creates are the same person.
 */
export const bootstrapTeamInput = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  countryCode,
  timezone: ianaTimezone,
});

export const updateMemberInput = createMemberInput.partial().extend({
  id: z.string().min(1),
  active: z.boolean().optional(),
});

export const memberIdInput = z.object({ id: z.string().min(1) });

export type CreateMemberInput = z.infer<typeof createMemberInput>;
export type UpdateMemberInput = z.infer<typeof updateMemberInput>;
