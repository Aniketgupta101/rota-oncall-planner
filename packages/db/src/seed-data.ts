/**
 * The demo team. The brief asks for at least five members across India, the
 * Gulf, Europe and the US so a reviewer can generate a rota immediately.
 *
 * The Gulf is represented by three countries on purpose: the UAE rests
 * Saturday-Sunday while Saudi Arabia and Qatar rest Friday-Saturday, so a
 * generated rota visibly exercises the per-country weekend rule rather than
 * looking like everyone shares a weekend.
 */
export type SeedMember = {
  /**
   * Fixed, so the demo team lands on the same ids in every database. The
   * generator breaks a score tie by member id, so random ids would let the
   * same team and month produce a different rota in staging than locally,
   * and a reviewer comparing two runs would see an unexplained difference.
   * Members created through the API keep getting random ids.
   */
  id: string;
  name: string;
  email: string;
  countryCode: string;
  timezone: string;
  role: 'lead' | 'engineer';
};

export const seedPassword = 'RotaDemo!2026';

export const seedMembers: SeedMember[] = [
  {
    id: 'mem_seed_lead',
    name: 'Maya Fernandes',
    email: 'lead@rota.demo',
    countryCode: 'GB',
    timezone: 'Europe/London',
    role: 'lead',
  },
  {
    id: 'mem_seed_priya',
    name: 'Priya Nair',
    email: 'priya@rota.demo',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    role: 'engineer',
  },
  {
    id: 'mem_seed_rohan',
    name: 'Rohan Mehta',
    email: 'rohan@rota.demo',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    role: 'engineer',
  },
  {
    id: 'mem_seed_omar',
    name: 'Omar Haddad',
    email: 'omar@rota.demo',
    countryCode: 'AE',
    timezone: 'Asia/Dubai',
    role: 'engineer',
  },
  {
    id: 'mem_seed_yusuf',
    name: 'Yusuf Al-Qahtani',
    email: 'yusuf@rota.demo',
    countryCode: 'SA',
    timezone: 'Asia/Riyadh',
    role: 'engineer',
  },
  {
    id: 'mem_seed_lena',
    name: 'Lena Fischer',
    email: 'lena@rota.demo',
    countryCode: 'DE',
    timezone: 'Europe/Berlin',
    role: 'engineer',
  },
  {
    id: 'mem_seed_dana',
    name: 'Dana Whitfield',
    email: 'dana@rota.demo',
    countryCode: 'US',
    timezone: 'America/New_York',
    role: 'engineer',
  },
  {
    id: 'mem_seed_marcus',
    name: 'Marcus Ruiz',
    email: 'marcus@rota.demo',
    countryCode: 'US',
    timezone: 'America/Los_Angeles',
    role: 'engineer',
  },
];
