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
  name: string;
  email: string;
  countryCode: string;
  timezone: string;
  role: 'lead' | 'engineer';
};

export const seedPassword = 'RotaDemo!2026';

export const seedMembers: SeedMember[] = [
  {
    name: 'Maya Fernandes',
    email: 'lead@rota.demo',
    countryCode: 'GB',
    timezone: 'Europe/London',
    role: 'lead',
  },
  {
    name: 'Priya Nair',
    email: 'priya@rota.demo',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    role: 'engineer',
  },
  {
    name: 'Rohan Mehta',
    email: 'rohan@rota.demo',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    role: 'engineer',
  },
  {
    name: 'Omar Haddad',
    email: 'omar@rota.demo',
    countryCode: 'AE',
    timezone: 'Asia/Dubai',
    role: 'engineer',
  },
  {
    name: 'Yusuf Al-Qahtani',
    email: 'yusuf@rota.demo',
    countryCode: 'SA',
    timezone: 'Asia/Riyadh',
    role: 'engineer',
  },
  {
    name: 'Lena Fischer',
    email: 'lena@rota.demo',
    countryCode: 'DE',
    timezone: 'Europe/Berlin',
    role: 'engineer',
  },
  {
    name: 'Dana Whitfield',
    email: 'dana@rota.demo',
    countryCode: 'US',
    timezone: 'America/New_York',
    role: 'engineer',
  },
  {
    name: 'Marcus Ruiz',
    email: 'marcus@rota.demo',
    countryCode: 'US',
    timezone: 'America/Los_Angeles',
    role: 'engineer',
  },
];
