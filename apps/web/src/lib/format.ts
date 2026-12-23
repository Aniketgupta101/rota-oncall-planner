/**
 * Time formatting lives here so every screen renders an instant the same way.
 *
 * The product's whole claim is being right about time, so a shift is always
 * shown with its zone, and the viewer is told when the assignee's local date
 * differs from their own.
 */

export function formatInZone(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone,
  }).format(new Date(iso));
}

export function timeOnly(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone,
  }).format(new Date(iso));
}

export function dateOnly(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone,
  }).format(new Date(iso));
}

export function zoneLabel(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    timeZoneName: 'short',
  }).formatToParts(new Date(iso));
  return parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
}

/** YYYY-MM-DD in the given zone, used to spot a day difference. */
export function isoDateIn(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** True when the shift falls on a different calendar day for the two zones. */
export function crossesDay(iso: string, viewerZone: string, otherZone: string): boolean {
  return isoDateIn(iso, viewerZone) !== isoDateIn(iso, otherZone);
}

export function viewerTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function monthLabel(year: number, month: number): string {
  return `${monthNames[month - 1] ?? ''} ${year}`;
}

/**
 * tRPC serialises Zod input errors as a JSON array inside `error.message`.
 * Turn that into readable sentences so the UI never displays raw JSON.
 */
export function formatApiError(message: string): string {
  const trimmed = message.trim();
  if (!trimmed.startsWith('[')) return message;
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (!Array.isArray(parsed)) return message;
    const issues = [
      ...new Set(
        parsed
          .map((item) =>
            typeof item === 'object' && item !== null && 'message' in item
              ? String((item as { message: unknown }).message)
              : null,
          )
          .filter((m): m is string => Boolean(m && m.trim().length > 0)),
      ),
    ];
    return issues.length > 0 ? issues.join(' · ') : message;
  } catch {
    return message;
  }
}
