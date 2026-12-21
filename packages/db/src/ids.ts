import { randomUUID } from 'node:crypto';

/**
 * Prefixed ids. A value that appears in a log or a URL says what it is, and a
 * member id can never be mistaken for a shift id in a query.
 */
export const ids = {
  member: () => `mem_${randomUUID()}`,
  rotaMonth: () => `mon_${randomUUID()}`,
  shift: () => `shf_${randomUUID()}`,
  swap: () => `swp_${randomUUID()}`,
  manualHoliday: () => `hol_${randomUUID()}`,
};
