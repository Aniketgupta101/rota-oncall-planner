import { z } from 'zod';

const nagerHoliday = z.object({
  date: z.string(),
  localName: z.string(),
  name: z.string(),
  countryCode: z.string(),
  global: z.boolean(),
  counties: z.array(z.string()).nullable(),
  types: z.array(z.string()),
});

const nagerResponse = z.array(nagerHoliday);
const availableCountries = z.array(z.object({ countryCode: z.string(), name: z.string() }));

const baseUrl = 'https://date.nager.at/api/v3';

export type FetchedHoliday = { countryCode: string; date: string; name: string };

/**
 * Only `global` holidays are kept. Nager also returns regional ones (a Bavarian
 * holiday is not a holiday in Berlin) and we store a country per member, not a
 * state, so treating those as national would block people who are working.
 */
export async function fetchPublicHolidays(
  countryCode: string,
  year: number,
  signal?: AbortSignal,
): Promise<FetchedHoliday[]> {
  const res = await fetch(`${baseUrl}/PublicHolidays/${year}/${countryCode.toUpperCase()}`, {
    signal,
  });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`Nager.Date returned ${res.status} for ${countryCode} ${year}`);

  const parsed = nagerResponse.parse(await res.json());
  return parsed
    .filter((h) => h.global && h.types.includes('Public'))
    .map((h) => ({ countryCode: h.countryCode.toUpperCase(), date: h.date, name: h.name }));
}

export async function fetchSupportedCountries(signal?: AbortSignal): Promise<Set<string>> {
  const res = await fetch(`${baseUrl}/AvailableCountries`, { signal });
  if (!res.ok) throw new Error(`Nager.Date returned ${res.status} for available countries`);
  const parsed = availableCountries.parse(await res.json());
  return new Set(parsed.map((c) => c.countryCode.toUpperCase()));
}
