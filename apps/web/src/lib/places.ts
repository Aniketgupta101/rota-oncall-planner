/**
 * Country and timezone are chosen together because a country alone is not
 * enough. The US and India both span choices someone has to make deliberately,
 * and a wrong zone silently moves a person's shifts.
 *
 * Shared by the team form and first-run setup so both offer the same places.
 */
export type Place = { country: string; timezone: string; label: string };

export const places: Place[] = [
  { country: 'IN', timezone: 'Asia/Kolkata', label: 'India · Kolkata' },
  { country: 'AE', timezone: 'Asia/Dubai', label: 'United Arab Emirates · Dubai' },
  { country: 'SA', timezone: 'Asia/Riyadh', label: 'Saudi Arabia · Riyadh' },
  { country: 'QA', timezone: 'Asia/Qatar', label: 'Qatar · Doha' },
  { country: 'KW', timezone: 'Asia/Kuwait', label: 'Kuwait · Kuwait City' },
  { country: 'BH', timezone: 'Asia/Bahrain', label: 'Bahrain · Manama' },
  { country: 'OM', timezone: 'Asia/Muscat', label: 'Oman · Muscat' },
  { country: 'GB', timezone: 'Europe/London', label: 'United Kingdom · London' },
  { country: 'DE', timezone: 'Europe/Berlin', label: 'Germany · Berlin' },
  { country: 'NL', timezone: 'Europe/Amsterdam', label: 'Netherlands · Amsterdam' },
  { country: 'PL', timezone: 'Europe/Warsaw', label: 'Poland · Warsaw' },
  { country: 'US', timezone: 'America/New_York', label: 'United States · New York' },
  { country: 'US', timezone: 'America/Chicago', label: 'United States · Chicago' },
  { country: 'US', timezone: 'America/Denver', label: 'United States · Denver' },
  { country: 'US', timezone: 'America/Los_Angeles', label: 'United States · Los Angeles' },
];

export const firstPlace: Place = places[0]!;

/** The place whose zone the browser is already in, so the common case is preselected. */
export function placeForViewer(timezone: string): Place {
  return places.find((p) => p.timezone === timezone) ?? firstPlace;
}
